import "server-only";
import type { z } from "zod";
import { ERROR_STATUS, type ErrorCode } from "@/contracts";
import { supabaseAdmin } from "./supabase-admin";

/** Lempar dari mana saja di route handler; handle() mengubahnya jadi respons error kontrak. */
export class HttpError extends Error {
  constructor(
    public code: ErrorCode,
    message: string = code,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const ok = (data: unknown, status = 200) => Response.json({ data }, { status });

export const fail = (code: ErrorCode, message: string = code, fields?: Record<string, string>) =>
  Response.json({ error: { code, message, ...(fields && { fields }) } }, { status: ERROR_STATUS[code] });

/**
 * Bungkus route handler: HttpError → respons error, error lain → 500 INTERNAL.
 * Contoh: export const POST = handle(async (req) => { ...; return ok(data, 201); });
 */
export const handle =
  <C>(fn: (req: Request, ctx: C) => Promise<Response>) =>
  async (req: Request, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof HttpError) return fail(e.code, e.message, e.fields);
      console.error(e);
      return fail("INTERNAL", "Terjadi kesalahan");
    }
  };

/** Validasi body JSON dengan skema dari @/contracts. Gagal → 400 VALIDATION_FAILED + fields. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const result = schema.safeParse(await req.json().catch(() => undefined));
  if (!result.success) {
    const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "body", i.message]));
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", fields);
  }
  return result.data;
}

/** Id user dari header Authorization: Bearer <token>. Untuk POST /api/profile (profil belum ada). */
export async function requireAuthId(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new HttpError("UNAUTHENTICATED");
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) throw new HttpError("UNAUTHENTICATED");
  return data.user.id;
}

/** User login yang profilnya lengkap dan tidak dibekukan. Dipakai hampir semua endpoint. */
export async function requireUser(req: Request) {
  const id = await requireAuthId(req);
  const { data: profil, error } = await supabaseAdmin
    .from("profiles")
    .select("id, is_admin, status")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!profil) throw new HttpError("PROFILE_INCOMPLETE");
  if (profil.status === "dibekukan") throw new HttpError("ACCOUNT_FROZEN");
  return { id, isAdmin: profil.is_admin as boolean };
}

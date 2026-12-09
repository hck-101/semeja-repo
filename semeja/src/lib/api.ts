import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { ERROR_STATUS, type ErrorCode } from "@/contracts";
import { Profile } from "@/models/profile";
import { supabaseAdmin } from "./supabase-admin";

/** Error API. Contoh: throw new HttpError("BLOCKED") */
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

/** Pembungkus endpoint: menangkap semua error dan mengubahnya jadi respons error. */
export const handle =
  <C>(fn: (req: Request, ctx: C) => Promise<Response>) =>
  async (req: Request, ctx: C) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      // Error internal Next (mis. bail-out prerender saat build karena membaca headers,
      // redirect, notFound) harus dilempar ulang agar ditangani Next, bukan jadi 500.
      unstable_rethrow(e);
      if (e instanceof HttpError) return fail(e.code, e.message, e.fields);
      console.error(e);
      return fail("INTERNAL", "Terjadi kesalahan");
    }
  };

/** Cek isi body sesuai skema. Kalau salah: 400. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const result = schema.safeParse(await req.json().catch(() => undefined));
  if (!result.success) {
    const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "body", i.message]));
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", fields);
  }
  return result.data;
}

/** Cek isi query string sesuai skema. Kalau salah: 400. */
export function parseQuery<T extends z.ZodType>(req: Request, schema: T): z.infer<T> {
  const result = schema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!result.success) {
    const fields = Object.fromEntries(result.error.issues.map((i) => [i.path.join(".") || "query", i.message]));
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", fields);
  }
  return result.data;
}

/** Cek login saja, tanpa cek profil. Khusus endpoint daftar profil. */
export async function requireAuthId(req: Request): Promise<string> {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) throw new HttpError("UNAUTHENTICATED");
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) throw new HttpError("UNAUTHENTICATED");
  return data.user.id;
}

/** Cek login dan profil sudah diisi. Cek dibekukan per Grup ada di fitur Grup (Dev 2). */
export async function requireUser(req: Request) {
  const id = await requireAuthId(req);
  const profil = await Profile.findByPk(id, { attributes: ["id"] });
  if (!profil) throw new HttpError("PROFILE_INCOMPLETE");
  return { id };
}

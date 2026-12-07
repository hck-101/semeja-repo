// Pembaca request di server: user dari token Bearer, dan body JSON yang divalidasi zod
import "server-only";
import type { z } from "zod";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { GagalApi } from "./respons";

export type UserLogin = { id: string };

// Ambil user dari header "Authorization: Bearer <access_token>", tolak jika profil belum ada atau dibekukan
export async function ambilUser(req: Request): Promise<UserLogin> {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new GagalApi("UNAUTHENTICATED");

  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new GagalApi("UNAUTHENTICATED");

  const { data: profil } = await supabaseAdmin().from("profiles").select("status").eq("id", data.user.id).maybeSingle();
  if (!profil) throw new GagalApi("PROFILE_INCOMPLETE");
  if (profil.status === "dibekukan") throw new GagalApi("ACCOUNT_FROZEN");

  return { id: data.user.id };
}

// Baca body JSON lalu validasi dengan skema zod dari kontrak (ZodError ditangani tanganiApi)
export async function bacaBody<S extends z.ZodType>(req: Request, skema: S): Promise<z.output<S>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new GagalApi("VALIDATION_FAILED", "Body harus berupa JSON");
  }
  return skema.parse(json);
}

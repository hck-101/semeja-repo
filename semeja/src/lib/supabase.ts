import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Supabase untuk autentikasi dan Realtime di browser. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

let supabasePendaftaran: typeof supabase = null;

export function getSupabasePendaftaran() {
  if (!url || !anonKey) return null;
  // Sesi dari signUp hanya digunakan untuk menyimpan profil awal.
  supabasePendaftaran ??= createClient(url, anonKey, {
    auth: {
      storageKey: "semeja-pendaftaran",
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  });
  return supabasePendaftaran;
}

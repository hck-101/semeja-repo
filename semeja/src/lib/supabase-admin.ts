import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Supabase akses penuh. Hanya di server, cek izin dulu sebelum dipakai. */
export const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

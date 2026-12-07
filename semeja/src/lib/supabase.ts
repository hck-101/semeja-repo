import { createClient } from "@supabase/supabase-js";

/** Client untuk browser: login/daftar dan baca data yang dilindungi RLS (ADR-0009). */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

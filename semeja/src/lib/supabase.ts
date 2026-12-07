import { createClient } from "@supabase/supabase-js";

/** Supabase untuk browser (login dan baca data). */
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Supabase untuk autentikasi dan Realtime di browser. */
export const supabase = url && anonKey ? createClient(url, anonKey) : null;

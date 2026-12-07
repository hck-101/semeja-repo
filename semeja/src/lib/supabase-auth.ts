import { z } from "zod";
import { apiError } from "@/lib/api-response";

const AuthUser = z.object({ id: z.string().uuid() });

// Memverifikasi access token lewat Supabase Auth sebelum menjalankan route API.
export async function requireSupabaseUser(request: Request): Promise<string | Response> {
  const authorization = request.headers.get("authorization");
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!token) {
    return apiError("UNAUTHENTICATED", "Silakan login untuk mencari tempat.");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return apiError("INTERNAL", "Konfigurasi autentikasi Supabase belum tersedia.");
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        authorization: `Bearer ${token}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });

    if (!response.ok) {
      return apiError("UNAUTHENTICATED", "Sesi login tidak valid atau sudah berakhir.");
    }

    const user = AuthUser.safeParse(await response.json());

    if (!user.success) {
      return apiError("UNAUTHENTICATED", "Data akun dari Supabase tidak valid.");
    }

    return user.data.id;
  } catch {
    return apiError("INTERNAL", "Tidak dapat menghubungi layanan autentikasi.");
  }
}

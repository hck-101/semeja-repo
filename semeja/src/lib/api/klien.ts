// Pemanggil /api dari browser: otomatis menyisipkan token login dan membuka bungkus { data } / { error }
import type { ErrorCode } from "@/contracts";
import { supabaseBrowser } from "@/lib/supabase/browser";

// Error dari API yang bisa ditampilkan di UI (message sudah bahasa Indonesia)
export class ErrorApi extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public status: number,
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

type OpsiPanggil = { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown };

// Contoh: const meja = await panggilApi<MejaDetail>(`/meja/${id}`)
export async function panggilApi<T>(path: string, { method = "GET", body }: OpsiPanggil = {}): Promise<T> {
  const { data } = await supabaseBrowser().auth.getSession();
  const token = data.session?.access_token;

  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const err = json?.error;
    throw new ErrorApi(err?.code ?? "INTERNAL", err?.message ?? "Terjadi kesalahan", res.status, err?.fields);
  }
  return json.data as T;
}

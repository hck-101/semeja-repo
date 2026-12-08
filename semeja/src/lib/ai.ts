import "server-only";
import type { z } from "zod";
import { HttpError } from "@/lib/api";

// Helper AI bersama (Dev 5): memanggil Gemini lewat REST, tanpa paket tambahan.
// Kunci di GEMINI_API_KEY (server saja). Model bisa diganti lewat GEMINI_MODEL.

const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const URL_API = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const gagal = (pesan = "Layanan AI sedang tidak tersedia. Coba lagi atau tulis manual.") => new HttpError("AI_UNAVAILABLE", pesan);

/** Kirim prompt, minta jawaban berbentuk JSON, kembalikan hasil JSON.parse. */
async function mintaJson(prompt: string): Promise<unknown> {
  const kunci = process.env.GEMINI_API_KEY;
  if (!kunci) throw gagal("AI belum dikonfigurasi (GEMINI_API_KEY kosong).");

  const res = await fetch(URL_API, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": kunci },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!res?.ok) throw gagal();

  const json = (await res.json().catch(() => null)) as { candidates?: { content?: { parts?: { text?: string }[] } }[] } | null;
  const teks = json?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return JSON.parse(teks);
  } catch {
    throw gagal("Jawaban AI tidak terbaca. Coba lagi.");
  }
}

/**
 * Minta JSON ke AI lalu validasi dengan skema. Kalau tidak lolos, dicoba sekali lagi.
 * Dipakai semua fitur AI (generate konten Challenge, nanti juga AI P2).
 */
export async function mintaTerstruktur<T>(prompt: string, schema: z.ZodType<T>): Promise<T> {
  for (let percobaan = 0; percobaan < 2; percobaan++) {
    const hasil = schema.safeParse(await mintaJson(prompt));
    if (hasil.success) return hasil.data;
  }
  throw gagal("Draf AI tidak sesuai format. Coba lagi.");
}

import "server-only";
import type { z } from "zod";
import { HttpError } from "@/lib/api";

const MODEL_UTAMA = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "") || "gemini-3.5-flash-lite";
const CADANGAN_DEFAULT = "gemini-3.1-flash-lite";
const CADANGAN_ENV = process.env.GEMINI_FALLBACK_MODEL?.trim().replace(/^models\//, "");
const MODEL_CADANGAN = CADANGAN_ENV && CADANGAN_ENV !== MODEL_UTAMA ? CADANGAN_ENV : CADANGAN_DEFAULT;

const PESAN_GAGAL = "Layanan Gemini sedang tidak tersedia. Coba lagi atau tulis secara manual.";
const gagal = (pesan = PESAN_GAGAL) => new HttpError("AI_UNAVAILABLE", pesan);
const ALASAN_DIBLOKIR = new Set(["SAFETY", "RECITATION", "BLOCKLIST", "PROHIBITED_CONTENT", "SPII", "IMAGE_SAFETY", "MODEL_ARMOR"]);

type JawabanGemini = {
  promptFeedback?: { blockReason?: string };
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
};

async function mintaJson(model: string, kunci: string, prompt: string): Promise<{ data: unknown } | { pesan: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": kunci },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: "application/json" },
    }),
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  if (!res) return { pesan: PESAN_GAGAL };
  if (!res.ok) {
    const bisaDicobaLagi = [404, 408, 429].includes(res.status) || res.status >= 500;
    if (bisaDicobaLagi) return { pesan: PESAN_GAGAL };
    throw gagal();
  }

  const json = (await res.json().catch(() => null)) as JawabanGemini | null;
  const kandidat = json?.candidates?.[0];
  if (json?.promptFeedback?.blockReason || (kandidat?.finishReason && ALASAN_DIBLOKIR.has(kandidat.finishReason))) {
    throw gagal("Gemini memblokir permintaan ini. Periksa topik atau materi, lalu coba lagi.");
  }
  if (kandidat?.finishReason === "MAX_TOKENS") return { pesan: "Jawaban dari Gemini terpotong. Coba lagi." };

  const parts = kandidat?.content?.parts;
  const teks = Array.isArray(parts) ? parts.filter((p) => !p?.thought && typeof p?.text === "string").map((p) => p.text).join("") : "";
  try {
    return { data: JSON.parse(teks) };
  } catch {
    return { pesan: "Jawaban dari Gemini tidak terbaca. Coba lagi." };
  }
}

/**
 * Gunakan model cadangan sekali jika model utama gagal sementara, tidak tersedia,
 * atau menghasilkan draf yang tidak dapat dipakai.
 */
export async function mintaTerstruktur<T>(prompt: string, schema: z.ZodType<T>): Promise<T> {
  const kunci = process.env.GEMINI_API_KEY?.trim();
  if (!kunci) throw gagal("Gemini belum dikonfigurasi.");

  let pesan = PESAN_GAGAL;
  for (const model of new Set([MODEL_UTAMA, MODEL_CADANGAN])) {
    const jawaban = await mintaJson(model, kunci, prompt);
    if ("pesan" in jawaban) {
      pesan = jawaban.pesan;
      continue;
    }
    const hasil = schema.safeParse(jawaban.data);
    if (hasil.success) {
      if (model !== MODEL_UTAMA) console.info("[Gemini] Draf berhasil dari model cadangan.");
      return hasil.data;
    }
    pesan = "Draf otomatis tidak sesuai format. Coba lagi.";
  }
  throw gagal(pesan);
}

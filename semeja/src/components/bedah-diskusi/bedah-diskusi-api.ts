import { BukaJawabanRespons, type SimpanBedahSoalBody, type SimpanDiskusiBody } from "@/contracts/bedah-diskusi";
import { ApiError, type ErrorCode } from "@/contracts/common";

const BATAS_WAKTU_MS = 10_000;

// Pesan server untuk kode ini ditulis endpoint milik dev lain; teks di sini menjamin Host tahu langkah berikutnya.
const PESAN_PER_KODE: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: "Sesi login berakhir. Masuk lagi, lalu coba sekali lagi.",
  CONTENT_LOCKED: "Konten sudah terkunci karena Meja sudah dimulai atau jam mulainya lewat.",
  NOT_MEJA_HOST: "Hanya Host atau co-host Meja ini yang bisa melakukannya.",
};

async function panggil(url: string, accessToken: string, init: RequestInit = {}): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(init.body ? { "content-type": "application/json" } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(BATAS_WAKTU_MS),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new Error("Server terlalu lama menjawab. Periksa koneksi, lalu coba lagi.");
    }
    throw new Error("Tidak bisa terhubung ke server. Periksa koneksi, lalu coba lagi.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) return payload;

  const parsed = ApiError.safeParse(payload);
  if (!parsed.success) throw new Error("Permintaan gagal diproses server. Coba lagi sebentar lagi.");
  throw new Error(PESAN_PER_KODE[parsed.data.error.code] ?? parsed.data.error.message);
}

export async function bukaJawaban(segmenId: string, itemId: string, accessToken: string): Promise<BukaJawabanRespons> {
  const url = `/api/segmen/${encodeURIComponent(segmenId)}/bedah-soal/${encodeURIComponent(itemId)}/buka`;
  const payload = await panggil(url, accessToken, { method: "POST" });
  const data = typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null;
  const parsed = BukaJawabanRespons.safeParse(data);
  if (!parsed.success) throw new Error("Jawaban terbuka, tetapi datanya tidak terbaca. Muat ulang halaman.");
  return parsed.data;
}

/** PUT konten bersama (Dev 5). Isi respons tidak dipakai: editor sudah memegang isi yang baru disimpan. */
export async function simpanKonten(
  segmenId: string,
  body: SimpanBedahSoalBody | SimpanDiskusiBody,
  accessToken: string,
): Promise<void> {
  await panggil(`/api/segmen/${encodeURIComponent(segmenId)}/konten`, accessToken, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

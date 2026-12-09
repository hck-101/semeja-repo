import type { z } from "zod";
import {
  BukaJawabanRespons,
  type BedahSoalItemInput,
  type PemantikInput,
  type SimpanBedahSoalBody,
  type SimpanDiskusiBody,
} from "@/contracts/bedah-diskusi";
import { GenerateKontenBody, GenerateKontenRespons } from "@/contracts/challenge";
import { ApiError, type ErrorCode } from "@/contracts/common";

const BATAS_WAKTU_MS = 10_000;
// Server menunggu Gemini sampai 30 detik dan mencoba ulang sekali kalau formatnya salah, jadi batas di HP lebih longgar.
const BATAS_WAKTU_AI_MS = 70_000;

// Pesan server untuk kode ini ditulis endpoint milik dev lain; teks di sini menjamin Host tahu langkah berikutnya.
const PESAN_PER_KODE: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: "Sesi Anda telah berakhir. Silakan masuk kembali, lalu coba sekali lagi.",
  CONTENT_LOCKED: "Konten sudah terkunci karena Meja sudah dimulai atau jam mulainya lewat.",
  NOT_MEJA_HOST: "Hanya pemandu atau pendamping pemandu Meja ini yang dapat melakukannya.",
};

type OpsiPanggil = { batasWaktuMs: number; pesanTimeout: string };

const OPSI_BIASA: OpsiPanggil = {
  batasWaktuMs: BATAS_WAKTU_MS,
  pesanTimeout: "Server terlalu lama menjawab. Periksa koneksi, lalu coba lagi.",
};

async function panggil(url: string, accessToken: string, init: RequestInit = {}, opsi = OPSI_BIASA): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        authorization: `Bearer ${accessToken}`,
        ...(init.body ? { "content-type": "application/json" } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(opsi.batasWaktuMs),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") throw new Error(opsi.pesanTimeout);
    throw new Error("Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) return payload;

  const parsed = ApiError.safeParse(payload);
  if (!parsed.success) throw new Error("Permintaan gagal diproses server. Coba kembali dalam beberapa saat.");
  throw new Error(PESAN_PER_KODE[parsed.data.error.code] ?? parsed.data.error.message);
}

function ambilData(payload: unknown): unknown {
  return typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null;
}

export async function bukaJawaban(segmenId: string, itemId: string, accessToken: string): Promise<BukaJawabanRespons> {
  const url = `/api/segmen/${encodeURIComponent(segmenId)}/bedah-soal/${encodeURIComponent(itemId)}/buka`;
  const payload = await panggil(url, accessToken, { method: "POST" });
  const parsed = BukaJawabanRespons.safeParse(ambilData(payload));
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

// ---------- Draf otomatis (POST /konten/generate milik Dev 5) ----------

type BodyGenerate = z.input<typeof GenerateKontenBody>;
export type CaraBedahSoalAi = Extract<BodyGenerate, { aktivitas: "bedah_soal" }>["cara"];

const OPSI_AI: OpsiPanggil = {
  batasWaktuMs: BATAS_WAKTU_AI_MS,
  pesanTimeout: "Waktu tunggu jawaban dari Gemini habis. Coba lagi atau tulis secara manual.",
};

// Server hanya membalas "Data tidak valid" untuk body yang salah, jadi dicek di sini dulu dengan skema yang sama.
const PESAN_TOPIK_PENDEK = "Topik segmen terlalu pendek untuk membuat draf. Ubah topik menjadi minimal 3 karakter, atau tulis secara manual.";

/** Hasilnya draf: belum tersimpan sampai Host menekan Simpan. */
async function mintaDraf(segmenId: string, body: BodyGenerate, accessToken: string, pesanTidakValid: string) {
  if (!GenerateKontenBody.safeParse(body).success) throw new Error(pesanTidakValid);
  const url = `/api/segmen/${encodeURIComponent(segmenId)}/konten/generate`;
  const payload = await panggil(url, accessToken, { method: "POST", body: JSON.stringify(body) }, OPSI_AI);
  const parsed = GenerateKontenRespons.safeParse(ambilData(payload));
  if (!parsed.success) throw new Error("Draf otomatis tidak terbaca. Coba lagi.");
  return parsed.data.draf;
}

export async function mintaDrafBedahSoal(segmenId: string, cara: CaraBedahSoalAi, accessToken: string): Promise<BedahSoalItemInput[]> {
  const pesanTidakValid = cara.mode === "topik" ? PESAN_TOPIK_PENDEK : "Ada soal yang terlalu panjang untuk dijawab secara otomatis. Persingkat soalnya, lalu coba lagi.";
  const draf = await mintaDraf(segmenId, { aktivitas: "bedah_soal", cara }, accessToken, pesanTidakValid);
  if (draf.aktivitas !== "bedah_soal") throw new Error("Draf otomatis tidak cocok dengan segmen ini. Muat ulang halaman.");
  return draf.item;
}

export async function mintaDrafDiskusi(segmenId: string, topik: string, accessToken: string): Promise<PemantikInput[]> {
  const draf = await mintaDraf(segmenId, { aktivitas: "diskusi", topik }, accessToken, PESAN_TOPIK_PENDEK);
  if (draf.aktivitas !== "diskusi") throw new Error("Draf otomatis tidak cocok dengan segmen ini. Muat ulang halaman.");
  return draf.pemantik;
}

/**
 * Kontrak Dev 4: konten Challenge Bedah soal dan Diskusi (ADR-0015).
 * Dev 5 memakai SimpanBedahSoalBody/SimpanDiskusiBody sebagai anggota union SimpanKontenBody, dan
 * KontenBedahSoal/KontenDiskusi sebagai bagian khusus aktivitas di KontenSegmen. Field bersama
 * (segmenId, topik, sumber, terkunci, indeksTampil) ada di bentuk dasar milik Dev 5.
 */
import { z } from "zod";
import { Id } from "./common";
import { SumberKonten } from "./enums";

/** Batas yang sama dipakai form editor (maxLength, tombol Tambah) supaya tidak berbeda dengan validasi server. */
export const BATAS_BEDAH_DISKUSI = {
  jumlahSoal: 30,
  panjangSoal: 1000,
  panjangJawaban: 3000,
  jumlahPemantik: 20,
  panjangPemantik: 500,
} as const;

// ---------- Bedah soal ----------

export const BedahSoalItemInput = z.object({
  soal: z.string().trim().min(1).max(BATAS_BEDAH_DISKUSI.panjangSoal),
  jawaban: z.string().trim().min(1).max(BATAS_BEDAH_DISKUSI.panjangJawaban),
});
export type BedahSoalItemInput = z.infer<typeof BedahSoalItemInput>;

/**
 * Host/co-host selalu menerima jawaban. Peserta menerima jawaban = null selama dibuka = false,
 * jadi jawaban tidak pernah sampai ke HP peserta sebelum Host menekan "Tampilkan jawaban".
 */
export const BedahSoalItem = z.object({
  id: Id,
  urutan: z.number().int().min(1),
  soal: z.string(),
  jawaban: z.string().nullable(),
  dibuka: z.boolean(),
});
export type BedahSoalItem = z.infer<typeof BedahSoalItem>;

/** PUT /api/segmen/:segmenId/konten — mengganti semua soal segmen. */
export const SimpanBedahSoalBody = z.object({
  aktivitas: z.literal("bedah_soal"),
  sumber: SumberKonten.default("manual"), // "ai" jika berasal dari draf generate, walau sudah diedit
  item: z.array(BedahSoalItemInput).min(1).max(BATAS_BEDAH_DISKUSI.jumlahSoal),
});
export type SimpanBedahSoalBody = z.infer<typeof SimpanBedahSoalBody>;

export const KontenBedahSoal = z.object({
  aktivitas: z.literal("bedah_soal"),
  item: z.array(BedahSoalItem),
});
export type KontenBedahSoal = z.infer<typeof KontenBedahSoal>;

/** POST /api/segmen/:segmenId/bedah-soal/:itemId/buka → soal itu, lengkap dengan jawabannya. */
export const BukaJawabanRespons = BedahSoalItem.extend({ jawaban: z.string(), dibuka: z.literal(true) });
export type BukaJawabanRespons = z.infer<typeof BukaJawabanRespons>;

// ---------- Diskusi ----------

export const PemantikInput = z.object({
  teks: z.string().trim().min(1).max(BATAS_BEDAH_DISKUSI.panjangPemantik),
});
export type PemantikInput = z.infer<typeof PemantikInput>;

export const Pemantik = PemantikInput.extend({
  id: Id,
  urutan: z.number().int().min(1),
});
export type Pemantik = z.infer<typeof Pemantik>;

/** PUT /api/segmen/:segmenId/konten — mengganti semua pemantik segmen. */
export const SimpanDiskusiBody = z.object({
  aktivitas: z.literal("diskusi"),
  sumber: SumberKonten.default("manual"),
  pemantik: z.array(PemantikInput).min(1).max(BATAS_BEDAH_DISKUSI.jumlahPemantik),
});
export type SimpanDiskusiBody = z.infer<typeof SimpanDiskusiBody>;

export const KontenDiskusi = z.object({
  aktivitas: z.literal("diskusi"),
  pemantik: z.array(Pemantik),
});
export type KontenDiskusi = z.infer<typeof KontenDiskusi>;

import "server-only";
import { QueryTypes } from "sequelize";
import { z } from "zod";
import { sequelize } from "@/lib/db";

/** Kuota paket gratis Geoapify. Setiap panggilan yang dipakai Semeja berbiaya 1 kredit. */
export const KUOTA_HARIAN = 3_000;

/**
 * Autocomplete berhenti memanggil Geoapify di 90% kuota dan beralih ke tempat tersimpan, supaya sisa kredit
 * dipakai untuk memilih tempat baru (dibutuhkan saat membuka Meja), bukan untuk saran ketik.
 */
const AMBANG_AUTOCOMPLETE = Math.floor(KUOTA_HARIAN * 0.9);
const AMBANG_PERINGATAN = Math.floor(KUOTA_HARIAN * 0.8);

export type JenisPanggilan = "autocomplete" | "place_details" | "reverse" | "geocode";

const BATAS_PER_JENIS: Record<JenisPanggilan, number> = {
  autocomplete: AMBANG_AUTOCOMPLETE,
  place_details: KUOTA_HARIAN,
  reverse: KUOTA_HARIAN,
  geocode: KUOTA_HARIAN,
};

const PESAN_AMBANG: [number, string][] = [
  [AMBANG_PERINGATAN, "Pemakaian Geoapify hari ini mencapai 80% kuota."],
  [AMBANG_AUTOCOMPLETE, "Pemakaian Geoapify hari ini mencapai 90% kuota; autocomplete beralih ke tempat tersimpan."],
  [KUOTA_HARIAN, "Kuota Geoapify hari ini habis; tempat baru tidak bisa dicari sampai besok (UTC)."],
];

const HasilCatat = z.object({ sebelum: z.number().int().nonnegative(), dicatat: z.boolean() });

/**
 * Cek sisa kuota lalu catat satu kredit dalam satu query. Mengembalikan false jika batas jenis ini sudah tercapai,
 * dan pemanggil tidak boleh memanggil Geoapify. Permintaan yang datang bersamaan bisa melewati batas beberapa kredit;
 * itu masih aman karena batas Geoapify bersifat lunak (tidak langsung memblokir).
 */
export async function pakaiKredit(jenis: JenisPanggilan): Promise<boolean> {
  let hasil: z.infer<typeof HasilCatat>;
  try {
    const rows = await sequelize.query(
      `WITH hari AS (
         SELECT (now() AT TIME ZONE 'utc')::date AS tanggal
       ), sebelum AS (
         SELECT coalesce(sum(p.jumlah), 0)::int AS total
         FROM geoapify_pemakaian p, hari
         WHERE p.tanggal = hari.tanggal
       ), naik AS (
         INSERT INTO geoapify_pemakaian (tanggal, jenis, jumlah)
         SELECT hari.tanggal, :jenis, 1 FROM hari, sebelum WHERE sebelum.total < :batas
         ON CONFLICT (tanggal, jenis)
           DO UPDATE SET jumlah = geoapify_pemakaian.jumlah + 1, diperbarui_at = now()
         RETURNING 1
       )
       SELECT sebelum.total AS sebelum, EXISTS (SELECT 1 FROM naik) AS dicatat FROM sebelum`,
      { replacements: { jenis, batas: BATAS_PER_JENIS[jenis] }, type: QueryTypes.SELECT },
    );
    hasil = HasilCatat.parse(rows[0]);
  } catch (error) {
    // Penghitung rusak tidak boleh mematikan pencarian tempat; kredit tetap dipakai tanpa tercatat.
    console.error("Pemakaian Geoapify gagal dicatat", error);
    return true;
  }

  if (!hasil.dicatat) return false;

  const sesudah = hasil.sebelum + 1;
  for (const [ambang, pesan] of PESAN_AMBANG) {
    if (hasil.sebelum < ambang && sesudah >= ambang) console.warn(`${pesan} (${sesudah}/${KUOTA_HARIAN})`);
  }
  return true;
}

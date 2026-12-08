import "server-only";
import type { RentangWaktu } from "@/contracts";

/** Selisih WIB dari UTC. Semua batas hari dihitung di zona ini, lalu disimpan sebagai UTC (ADR-0002). */
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SEHARI_MS = 24 * 60 * 60 * 1000;

/**
 * Batas waktu untuk filter penemuan.
 * `hanyaBerjalan` = abaikan jadwal, cukup Meja yang jamnya sedang hidup.
 */
export type RentangPenemuan = {
  mulai: Date | null;
  selesai: Date | null;
  hanyaBerjalan: boolean;
};

/** Awal hari WIB yang memuat `saat`, dinyatakan dalam UTC. */
function awalHariWib(saat: Date): Date {
  const wib = new Date(saat.getTime() + WIB_OFFSET_MS);
  const tengahMalamWib = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  return new Date(tengahMalamWib - WIB_OFFSET_MS);
}

/**
 * Terjemahkan filter waktu peta/daftar menjadi batas tanggal.
 * "minggu_ini" di penemuan berarti 7 hari ke depan dari sekarang, bukan minggu kalender
 * seperti di leaderboard — keputusan tim di docs/pembagian-tugas.md.
 */
export function rentangPenemuan(waktu: RentangWaktu, saat: Date = new Date()): RentangPenemuan {
  if (waktu === "sekarang") return { mulai: null, selesai: null, hanyaBerjalan: true };

  if (waktu === "hari_ini") {
    const mulai = awalHariWib(saat);
    return { mulai, selesai: new Date(mulai.getTime() + SEHARI_MS), hanyaBerjalan: false };
  }

  return { mulai: saat, selesai: new Date(saat.getTime() + 7 * SEHARI_MS), hanyaBerjalan: false };
}

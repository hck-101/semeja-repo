/**
 * Helper Leaderboard Grup (Dev 2). Server-only.
 *
 * Membaca view `leaderboard_grup` (waktu belajar di Meja yang sudah selesai, per minggu WIB; ADR-0008).
 * Cek izin TIDAK ada di sini: route memakai `wajibAnggota` dari `izin-grup.ts`.
 */
import "server-only";
import { QueryTypes } from "sequelize";
import type { z } from "zod";
import type { Leaderboard } from "@/contracts";
import { sequelize } from "./db";

export type LeaderboardData = z.infer<typeof Leaderboard>;

/** Banyak baris teratas yang dikirim. Baris milik pengguna login tetap dikirim walau di luar batas ini. */
const BATAS_BARIS = 20;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const SEHARI_MS = 24 * 60 * 60 * 1000;

/**
 * Awal minggu kalender WIB (Senin 00:00 WIB) yang memuat `saat`, dalam UTC.
 * Harus sama persis dengan kolom `minggu` di view supaya bisa dibandingkan dengan `=`.
 */
export function awalMingguWib(saat: Date = new Date()): Date {
  const wib = new Date(saat.getTime() + WIB_OFFSET_MS);
  // getUTCDay(): Minggu = 0, Senin = 1. Hitung mundur ke Senin terdekat.
  const mundurHari = (wib.getUTCDay() + 6) % 7;
  const tengahMalamWib = Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate());
  return new Date(tengahMalamWib - mundurHari * SEHARI_MS - WIB_OFFSET_MS);
}

type BarisPeringkat = {
  profile_id: string;
  username: string;
  nama: string;
  detik: number;
  jumlah_meja: number;
  peringkat: number;
};

/**
 * Peringkat anggota satu Grup dari waktu belajar di Meja Grup itu.
 * - `week`: hanya Meja yang selesai sejak Senin 00:00 WIB minggu ini; `all`: semua minggu.
 * - Hanya anggota yang masih di Grup; mantan anggota tidak ikut diperingkat.
 * - Nilai sama mendapat peringkat sama (rank), urutan tampil lalu mengikuti username.
 * @param grupId Id Grup (izin sudah dicek route).
 * @param userId Pengguna login, untuk `isSaya` dan supaya barisnya selalu ikut dikirim.
 */
export async function ambilLeaderboard(grupId: string, userId: string, range: "week" | "all"): Promise<LeaderboardData> {
  const mulai = range === "week" ? awalMingguWib() : null;
  const baris = await sequelize.query<BarisPeringkat>(
    `with skor as (
       select l.profile_id, sum(l.detik)::int as detik, sum(l.jumlah_meja)::int as jumlah_meja
         from leaderboard_grup l
         join grup_anggota a on a.grup_id = l.grup_id and a.profile_id = l.profile_id
        where l.grup_id = $1 and ($2::timestamptz is null or l.minggu = $2::timestamptz)
        group by l.profile_id
       having sum(l.detik) > 0
     ), urut as (
       select s.*, p.username, p.nama,
              rank() over (order by s.detik desc)::int as peringkat,
              row_number() over (order by s.detik desc, p.username) as n
         from skor s
         join profiles p on p.id = s.profile_id
     )
     select profile_id, username, nama, detik, jumlah_meja, peringkat
       from urut
      where n <= $3 or profile_id = $4
      order by n`,
    { bind: [grupId, mulai?.toISOString() ?? null, BATAS_BARIS, userId], type: QueryTypes.SELECT },
  );

  return {
    range,
    mulai: mulai?.toISOString() ?? null,
    baris: baris.map(b => ({
      peringkat: b.peringkat,
      profil: { id: b.profile_id, username: b.username, nama: b.nama },
      detik: b.detik,
      jumlahMeja: b.jumlah_meja,
      isSaya: b.profile_id === userId,
    })),
  };
}

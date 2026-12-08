// Tipe dan helper data untuk layar Grup (Dev 2). Data Grup asli diambil dari /api/groups lewat group-api.ts.
import type { z } from "zod";
import type { ProfilRingkas } from "@/contracts/akun";
import type { Anggota, GrupDetail, Permintaan, RakItem } from "@/contracts/grup";
import type { LaporanUntukOwner, Pembekuan } from "@/contracts/moderasi";

export type AnggotaGrup = z.infer<typeof Anggota>;
export type PermintaanGrup = z.infer<typeof Permintaan>;
export type MateriGrup = z.infer<typeof RakItem>;

type Agenda = {
  mejaId?: string;
  judul: string;
  waktu: string;
  tempat: string;
};

/**
 * Semua data satu Grup yang dipakai layar Grup dan form Buka Meja (Dev 3).
 * `detail`, `anggota`, dan `permintaan` berasal dari API. `rak`, `agenda`, `riwayat`,
 * `laporan`, dan `pembekuan` belum punya API (P1 / milik dev lain), jadi selalu kosong.
 */
export type GrupPreviewData = {
  detail: GrupDetail;
  anggota: AnggotaGrup[];
  permintaan: PermintaanGrup[];
  rak: MateriGrup[];
  agenda: Agenda[];
  riwayat: Agenda[];
  laporan: LaporanUntukOwner[];
  pembekuan: Pembekuan[];
};

/**
 * Akun pratinjau. Masih dipakai form Buka Meja (Dev 3) dan panel Rak sebagai "saya",
 * karena kedua bagian itu belum tersambung ke API. Jangan dipakai untuk data Grup asli.
 */
export const akunContoh: ProfilRingkas = {
  id: "20000000-0000-4000-8000-000000000010",
  nama: "Nara Putri",
  username: "nara",
};

/**
 * Susun data layar Grup dari respons API.
 * @param detail `GrupDetail` dari `GET /api/groups/:id`.
 * @param anggota daftar anggota (kosong untuk non-anggota).
 * @param permintaan permintaan pending (hanya diisi untuk Owner).
 * @returns data Grup dengan bagian yang belum punya API dikosongkan.
 */
export function dataGrup(detail: GrupDetail, anggota: AnggotaGrup[], permintaan: PermintaanGrup[]): GrupPreviewData {
  return { detail, anggota, permintaan, rak: [], agenda: [], riwayat: [], laporan: [], pembekuan: [] };
}

/** Label visibilitas Grup untuk ditampilkan. */
export function visibilitasLabel(visibilitas: GrupDetail["visibilitas"]) {
  return visibilitas === "publik" ? "Publik" : "Privat";
}

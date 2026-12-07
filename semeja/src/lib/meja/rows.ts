// Bentuk baris tabel Meja persis seperti di database (snake_case), sesuai db/migrations
import type { z } from "zod";
import type { AktivitasRundown, StatusMeja, StatusSegmen, SumberKonten } from "@/contracts";

export type MejaRow = {
  id: string;
  grup_id: string;
  host_id: string;
  cohost_id: string | null;
  tempat_id: string;
  mapel: string;
  topik: string;
  mulai_rencana: string;
  selesai_rencana: string;
  patokan_teks: string | null;
  patokan_foto_path: string | null;
  suasana: string | null;
  status: StatusMeja;
  jam_mulai_at: string | null;
  istirahat_sejak: string | null;
  total_istirahat_detik: number;
  segmen_aktif_id: string | null;
  selesai_at: string | null;
  alasan_batal: string | null;
  catatan_host: string | null;
  qr_secret: string;
  created_at: string;
};

export type SegmenRow = {
  id: string;
  meja_id: string;
  urutan: number;
  aktivitas: AktivitasRundown;
  catatan: string | null;
  durasi_rencana_menit: number;
  status: StatusSegmen;
  mulai_at: string | null;
  selesai_at: string | null;
  jeda_detik: number;
  topik: string | null;
  sumber_konten: z.infer<typeof SumberKonten> | null;
  indeks_tampil: number;
  created_at: string;
};

export type PesertaRow = {
  meja_id: string;
  profile_id: string;
  gabung_at: string;
  checkin_at: string | null;
  meja_detik_saat_checkin: number | null;
  pulang_at: string | null;
  durasi_detik: number | null;
  kalimat: string | null;
  created_at: string;
};

// Kolom jam Meja yang diubah oleh terapkanAksi()
export type KolomJamMeja = Pick<
  MejaRow,
  "status" | "jam_mulai_at" | "istirahat_sejak" | "total_istirahat_detik" | "segmen_aktif_id" | "selesai_at"
>;

// Kolom realisasi segmen yang diubah oleh terapkanAksi()
export type KolomJamSegmen = Pick<SegmenRow, "id" | "status" | "mulai_at" | "selesai_at" | "jeda_detik">;

// Baris baru meja_segmen saat Buka Meja atau tambah segmen
export type SegmenInsert = Pick<SegmenRow, "meja_id" | "urutan" | "aktivitas" | "catatan" | "durasi_rencana_menit" | "topik">;

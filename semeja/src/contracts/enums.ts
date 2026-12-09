/** Enum yang sama persis dengan enum Postgres di ERD (docs/erd.md). */
import { z } from "zod";

export const SumberSesi = z.enum(["solo", "meja"]);
export const ModeTimer = z.enum(["pomodoro", "kustom"]);
export const VisibilitasGrup = z.enum(["publik", "privat"]);
export const PeranGrup = z.enum(["owner", "anggota"]);
export const StatusPermintaan = z.enum(["pending", "diterima", "ditolak"]);
export const JenisRak = z.enum(["link", "file"]);
/** istirahat = sedang di segmen istirahat terencana; jeda = Host menekan Jeda (istirahat mendadak). */
export const StatusMeja = z.enum(["terjadwal", "berlangsung", "istirahat", "jeda", "selesai", "dibatalkan"]);
export const StatusSegmen = z.enum(["menunggu", "berjalan", "selesai", "dilewati"]);
export const AktivitasRundown = z.enum([
  "belajar_mandiri",
  "istirahat",
  // Challenge:
  "flashcard",
  "quiz",
  "presentasi",
  "bedah_soal",
  "diskusi",
]);
/** Aktivitas yang disebut "Challenge". Hanya flashcard & quiz yang punya konten; sisanya hanya timer. */
export const AKTIVITAS_CHALLENGE = ["flashcard", "quiz", "presentasi", "bedah_soal", "diskusi"] as const;
export const SumberKonten = z.enum(["manual", "ai"]);
export const TargetLaporan = z.enum(["user", "meja", "rak_item"]);
export const StatusLaporan = z.enum(["baru", "ditinjau", "selesai"]);
/** Tindakan Owner Grup atas laporan (tidak ada admin platform, ADR-0012). */
export const TindakanLaporan = z.enum(["abaikan", "hapus_konten", "bekukan"]);
/** berikutnya = "Lanjut ke [segmen berikutnya]"; jeda/lanjut = istirahat mendadak di luar rundown. */
export const AksiJamMeja = z.enum(["mulai", "berikutnya", "jeda", "lanjut", "selesai"]);
export const RentangWaktu = z.enum(["sekarang", "hari_ini", "minggu_ini"]);
export const JenisNotifikasi = z.enum([
  "meja_baru",
  "meja_batal",
  "permintaan_gabung",
  "permintaan_diterima",
  "permintaan_ditolak",
  "laporan_baru", // ke Owner
  "laporan_ditangani", // ke pelapor
  "dibekukan", // ke pengguna yang dibekukan
]);

export type StatusMeja = z.infer<typeof StatusMeja>;
export type AksiJamMeja = z.infer<typeof AksiJamMeja>;
export type StatusSegmen = z.infer<typeof StatusSegmen>;
export type AktivitasRundown = z.infer<typeof AktivitasRundown>;
export type VisibilitasGrup = z.infer<typeof VisibilitasGrup>;
export type RentangWaktu = z.infer<typeof RentangWaktu>;

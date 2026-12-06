/** Kontrak Dev 4 (notifikasi) dan Dev 5 (blokir, laporan, admin, AI). */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { SegmenRencana } from "./meja";
import { AksiAdmin, JenisNotifikasi, StatusLaporan, TargetLaporan } from "./enums";

// ---------- Notifikasi ----------

export const Notifikasi = z.object({
  id: Id,
  jenis: JenisNotifikasi,
  judul: z.string(), // "Meja baru di English Club Jaksel"
  isi: z.string(),
  tautan: z.string(), // path di aplikasi, misal "/meja/<id>"
  dibaca: z.boolean(),
  dibuatAt: Timestamp,
});
export type Notifikasi = z.infer<typeof Notifikasi>;

export const TandaiDibacaBody = z.object({ ids: z.array(Id).min(1).max(100) });

// ---------- Blokir & laporan ----------

export const BlokirBody = z.object({ userId: Id });

export const AlasanLaporan = z.enum(["pelecehan", "spam", "konten_tidak_pantas", "akun_palsu", "keamanan", "lainnya"]);

export const LaporanBody = z.object({
  targetJenis: TargetLaporan,
  targetId: Id,
  alasan: AlasanLaporan,
  detail: z.string().max(500).optional(),
});

// ---------- Admin (P1) ----------

export const LaporanAdmin = z.object({
  id: Id,
  pelapor: ProfilRingkas,
  targetJenis: TargetLaporan,
  targetId: Id,
  targetLabel: z.string(), // nama user / grup / judul Meja untuk ditampilkan
  alasan: AlasanLaporan,
  detail: z.string().nullable(),
  status: StatusLaporan,
  dibuatAt: Timestamp,
});

export const AksiAdminBody = z.object({ aksi: AksiAdmin, catatan: z.string().max(500).optional() });

// ---------- AI (P2) ----------

export const AiRundownBody = z.object({
  mapel: z.string(),
  topik: z.string(),
  durasiMenit: z.number().int().min(15).max(720),
  suasana: z.string().optional(),
});
export const AiRundownRespons = z.object({ segmen: z.array(SegmenRencana) });

export const AiFlashcardBody = z.object({ mejaId: Id, storagePath: z.string() });
export const Flashcard = z.object({ depan: z.string(), belakang: z.string() });
export const AiFlashcardRespons = z.object({ flashcards: z.array(Flashcard) });

export const AiRingkasanBody = z.object({ mejaId: Id });
export const AiRingkasanRespons = z.object({ ringkasan: z.string() });

/**
 * Kontrak Dev 4 (notifikasi), Dev 5 (blokir, laporan, AI P2) dan Dev 2 (penanganan laporan oleh Owner, pembekuan).
 * Tidak ada admin platform: laporan ditangani Owner Grup (ADR-0012).
 */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { SegmenRencana } from "./meja";
import { JenisNotifikasi, StatusLaporan, TargetLaporan, TindakanLaporan } from "./enums";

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

/** GET /api/notifications?cursor= — cursor diambil apa adanya dari nextCursor respons sebelumnya. */
export const NotifikasiQuery = z.object({
  cursor: z.string().max(200).optional(),
});

/** GET /api/notifications/unread */
export const JumlahBelumDibaca = z.object({ jumlah: z.number().int().nonnegative() });
export type JumlahBelumDibaca = z.infer<typeof JumlahBelumDibaca>;

/**
 * Isi kolom notifikasi.data per jenis. Nama Grup dan topik disalin saat dikirim supaya notifikasi lama tetap
 * terbaca walau Grup diganti nama atau Meja dihapus. Server menyusun judul/isi/tautan dari data ini.
 * Dikirim lewat kirimNotifikasi() (src/lib/notifikasi.ts); pg_cron menulis bentuk yang sama lewat SQL.
 */
export const DataNotifikasi = z.discriminatedUnion("jenis", [
  z.object({
    jenis: z.literal("meja_baru"),
    data: z.object({ mejaId: Id, grupNama: z.string(), topik: z.string(), mulaiRencana: Timestamp }),
  }),
  z.object({
    jenis: z.literal("meja_batal"),
    data: z.object({
      mejaId: Id,
      grupNama: z.string(),
      topik: z.string(),
      otomatis: z.boolean(), // true jika dibatalkan pg_cron karena tidak ada check-in
      alasan: z.string().nullable(),
    }),
  }),
  z.object({
    jenis: z.literal("permintaan_gabung"),
    data: z.object({ grupId: Id, grupNama: z.string(), pemohonUsername: z.string() }),
  }),
  z.object({ jenis: z.literal("permintaan_diterima"), data: z.object({ grupId: Id, grupNama: z.string() }) }),
  z.object({ jenis: z.literal("permintaan_ditolak"), data: z.object({ grupId: Id, grupNama: z.string() }) }),
  z.object({ jenis: z.literal("laporan_baru"), data: z.object({ grupId: Id, grupNama: z.string() }) }),
  z.object({ jenis: z.literal("laporan_ditangani"), data: z.object({ grupId: Id, grupNama: z.string() }) }),
  z.object({
    jenis: z.literal("dibekukan"),
    data: z.object({ grupId: Id, grupNama: z.string(), sampai: Timestamp }),
  }),
]);
export type DataNotifikasi = z.infer<typeof DataNotifikasi>;

// ---------- Blokir ----------

export const BlokirBody = z.object({ userId: Id });

// ---------- Laporan (dikirim anggota, ditangani Owner Grup) ----------

export const AlasanLaporan = z.enum(["pelecehan", "spam", "konten_tidak_pantas", "akun_palsu", "keamanan", "lainnya"]);

/**
 * POST /api/reports
 * Target harus berada di Grup `grupId`: anggota Grup (user), Meja Grup itu, atau item Rak Grup itu.
 * Owner Grup tidak bisa dilaporkan → CANNOT_REPORT_OWNER.
 */
export const LaporanBody = z.object({
  grupId: Id,
  targetJenis: TargetLaporan,
  targetId: Id,
  alasan: AlasanLaporan,
  detail: z.string().max(500).optional(),
});

/** GET /api/groups/:id/reports (hanya Owner). Identitas pelapor hanya terlihat oleh Owner. */
export const LaporanUntukOwner = z.object({
  id: Id,
  pelapor: ProfilRingkas,
  targetJenis: TargetLaporan,
  targetId: Id,
  targetLabel: z.string(), // nama user / judul Meja / judul item Rak
  /** Pengguna yang akan dibekukan jika Owner memilih "bekukan": user terlapor, host Meja, atau pengunggah item Rak. */
  penanggungJawab: ProfilRingkas,
  alasan: AlasanLaporan,
  detail: z.string().nullable(),
  status: StatusLaporan,
  tindakan: TindakanLaporan.nullable(),
  dibuatAt: Timestamp,
});
export type LaporanUntukOwner = z.infer<typeof LaporanUntukOwner>;

/** Query GET /api/groups/:id/reports. Tanpa `status` = semua status. Respons: `page(LaporanUntukOwner)`. */
export const LaporanOwnerQuery = z.object({
  status: StatusLaporan.optional(),
  cursor: z.string().max(200).optional(),
});

/**
 * POST /api/groups/:id/reports/:reportId/action (hanya Owner)
 * - abaikan: tutup laporan
 * - hapus_konten: hapus item Rak, atau batalkan Meja
 * - bekukan: pembekuan 3 hari untuk penanggungJawab dan tutup laporan terbuka yang langsung menargetkan pengguna tersebut di Grup ini
 */
export const TindakLaporanBody = z.object({
  aksi: TindakanLaporan,
  catatan: z.string().max(500).optional(),
});

// ---------- Pembekuan (per Grup) ----------

export const PEMBEKUAN_HARI = 3;

/**
 * Selama dibekukan: tetap anggota, masih bisa melihat Grup dan Rak,
 * tetapi tidak bisa Gabung Meja / check-in di Meja Grup itu (FROZEN_IN_GROUP),
 * dan dikeluarkan dari Meja Grup itu yang masih terjadwal.
 */
export const Pembekuan = z.object({
  id: Id,
  profil: ProfilRingkas,
  sampai: Timestamp,
  laporanId: Id.nullable(),
  dibuatAt: Timestamp,
});
export type Pembekuan = z.infer<typeof Pembekuan>;

// ---------- AI (P2) ----------

export const AiRundownBody = z.object({
  mapel: z.string().trim().min(1).max(60), // batas sama dengan BuatMejaBody
  topik: z.string().trim().min(1).max(120),
  durasiMenit: z.number().int().min(15).max(720),
  suasana: z.string().trim().max(200).optional(),
});
export const AiRundownRespons = z.object({ segmen: z.array(SegmenRencana) });

export const AiRingkasanBody = z.object({ mejaId: Id });
export const AiRingkasanRespons = z.object({ ringkasan: z.string() });

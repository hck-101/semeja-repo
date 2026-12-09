/** Kontrak Dev 3: Meja, segmen rundown, materi dari Rak, gabung, check-in QR, jam Meja, review. */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { GrupRingkas, KeanggotaanSaya, RakItemRingkas } from "./grup";
import { LokasiMeja } from "./tempat";
import { AKTIVITAS_CHALLENGE, AksiJamMeja, AktivitasRundown, StatusMeja, StatusSegmen, SumberKonten } from "./enums";

// ---------- Jam Meja (ADR-0004, ADR-0010) ----------

/**
 * Status jam Meja. Detik berjalan TIDAK dikirim; klien menghitungnya dengan detikMeja() di clock.ts.
 * Payload ini juga yang disiarkan lewat Supabase Realtime (lihat MejaRealtimeEvent).
 */
export const JamMeja = z.object({
  status: StatusMeja,
  jamMulaiAt: Timestamp.nullable(),
  /** Terisi saat status = istirahat (segmen istirahat) atau jeda (istirahat mendadak). */
  istirahatSejak: Timestamp.nullable(),
  totalIstirahatDetik: z.number().int().min(0),
  selesaiAt: Timestamp.nullable(),
  segmenAktifId: Id.nullable(),
  serverNow: Timestamp, // untuk mengoreksi selisih jam HP
});
export type JamMeja = z.infer<typeof JamMeja>;

// ---------- Segmen rundown ----------

/** true untuk lima aktivitas Challenge (flashcard, quiz, presentasi, bedah_soal, diskusi). */
export const adalahChallenge = (aktivitas: AktivitasRundown) => AKTIVITAS_CHALLENGE.some((a) => a === aktivitas);

/** Satu segmen saat Host menyusun rundown (form Buka Meja, saran AI). */
export const SegmenRencana = z.object({
  aktivitas: AktivitasRundown, // "istirahat" = waktunya tidak dihitung sebagai belajar
  durasiRencanaMenit: z.number().int().min(5).max(240),
  catatan: z.string().max(200).nullable().default(null),
  /** Topik segmen Challenge (ADR-0015), dipakai AI membuat konten. Wajib untuk Challenge, diabaikan server untuk aktivitas lain. */
  topik: z.string().trim().max(120).nullable().default(null),
});
export type SegmenRencana = z.infer<typeof SegmenRencana>;

/** Aturan bersama body Meja dan tambah segmen: segmen Challenge harus punya topik. */
const topikChallengeTerisi = (s: { aktivitas: AktivitasRundown; topik: string | null }) => !adalahChallenge(s.aktivitas) || Boolean(s.topik);

/** Segmen seperti yang dikirim server. */
export const Segmen = z.object({
  id: Id,
  urutan: z.number().int(),
  aktivitas: AktivitasRundown,
  catatan: z.string().nullable(),
  durasiRencanaMenit: z.number().int(),
  /** Jam mulai rencana, dihitung dari mulaiRencana Meja + durasi segmen sebelumnya. */
  mulaiRencana: Timestamp,
  status: StatusSegmen,
  mulaiAt: Timestamp.nullable(),
  selesaiAt: Timestamp.nullable(),
  /** Total jeda yang terjadi di dalam segmen ini (tidak dihitung sebagai realita). */
  jedaDetik: z.number().int().min(0),
  /** Topik segmen Challenge; null untuk aktivitas lain. */
  topik: z.string().nullable(),
  /** Jumlah item konten Challenge yang sudah disiapkan (kartu, soal, slide, item bedah soal, pemantik); 0 untuk aktivitas lain. Lihat challenge.ts. */
  jumlahKonten: z.number().int().min(0),
  /** Asal konten yang tersimpan; null jika belum ada konten. */
  sumberKonten: SumberKonten.nullable(),
  /** Slide/soal/pemantik yang sedang ditampilkan Host (Presentasi, Bedah soal, Diskusi); 0 untuk aktivitas lain. */
  indeksTampil: z.number().int().min(0),
});
export type Segmen = z.infer<typeof Segmen>;

// ---------- Objek Meja ----------

/** Versi ringkas, dipakai di peta, daftar, dan halaman Grup (DIPAKAI DEV 2 & DEV 4). */
export const MejaRingkas = z.object({
  id: Id,
  grup: GrupRingkas.pick({ id: true, nama: true, visibilitas: true }),
  mapel: z.string(),
  topik: z.string(),
  mulaiRencana: Timestamp,
  selesaiRencana: Timestamp, // = mulaiRencana + total durasi segmen
  status: StatusMeja,
  aktivitasSekarang: AktivitasRundown.nullable(), // untuk label "Sekarang: Quiz" di peta/daftar
  jumlahGabung: z.number().int(),
  jumlahHadir: z.number().int(), // yang sudah check-in
  aktifTerakhirAt: Timestamp.nullable(), // untuk label "aktif X menit lalu"
  lokasi: LokasiMeja,
});
export type MejaRingkas = z.infer<typeof MejaRingkas>;

<<<<<<< HEAD
/**
 * Respons GET /api/groups/:id/meja (Dev 2): Meja satu Grup untuk tab Meja di detail Grup.
 * `akanDatang` = terjadwal/berjalan, mulai paling awal dulu; `riwayat` = selesai/dibatalkan, terbaru dulu (maks. 20).
 */
export const MejaGrup = z.object({
  akanDatang: z.array(MejaRingkas),
  riwayat: z.array(MejaRingkas),
});
export type MejaGrup = z.infer<typeof MejaGrup>;
=======
/** GET /api/meja/riwayat */
export const RiwayatMeja = z.array(MejaRingkas.pick({ id: true, topik: true, mulaiRencana: true, jumlahHadir: true }).extend({
  grup: MejaRingkas.shape.grup.pick({ nama: true }),
  status: z.enum(["selesai", "dibatalkan"]),
}));
export type RiwayatMeja = z.infer<typeof RiwayatMeja>;
>>>>>>> a496d49a1d88691185e0e230a081c40f89229fdb

/** Status pengguna yang login terhadap Meja ini. */
export const SayaDiMeja = z.object({
  isHost: z.boolean(),
  isCohost: z.boolean(),
  sudahGabung: z.boolean(),
  checkinAt: Timestamp.nullable(),
  pulangAt: Timestamp.nullable(),
  /** Detik jam Meja saat saya check-in; dipakai detikPeserta(). Null jika belum check-in. */
  mejaDetikSaatCheckin: z.number().int().nullable(),
  /** Waktu belajar saya yang sudah tersimpan saat pulang duluan / Meja selesai. Null jika belum pulang. */
  durasiDetik: z.number().int().nullable(),
});
export type SayaDiMeja = z.infer<typeof SayaDiMeja>;

/** GET /api/meja/:id */
export const MejaDetail = MejaRingkas.extend({
  host: ProfilRingkas,
  cohost: ProfilRingkas.nullable(),
  /** Patokan hanya dikirim jika lokasi.tingkat = "persis". */
  patokanTeks: z.string().nullable(),
  patokanFotoUrl: z.string().url().nullable(),
  suasana: z.string().nullable(),
  /** Alasan dari Host saat membatalkan Meja; null jika tidak dibatalkan atau dibatalkan otomatis. */
  alasanBatal: z.string().nullable(),
  segmen: z.array(Segmen), // urut berdasarkan `urutan`
  /** Materi Meja: item Rak Grup yang dilampirkan Host. Hanya untuk anggota Grup; selain itu []. */
  materi: z.array(RakItemRingkas),
  jam: JamMeja,
  saya: SayaDiMeja,
  keanggotaan: KeanggotaanSaya,
  /** Nama peserta hanya untuk sesama peserta; selain itu null. */
  peserta: z
    .array(z.object({ profil: ProfilRingkas, checkinAt: Timestamp.nullable(), pulangAt: Timestamp.nullable() }))
    .nullable(),
});
export type MejaDetail = z.infer<typeof MejaDetail>;

// ---------- Body ----------

const MAKS_TOTAL_MENIT = 12 * 60;
const totalMenit = (s: { durasiRencanaMenit: number }[]) => s.reduce((n, x) => n + x.durasiRencanaMenit, 0);

/**
 * POST /api/groups/:id/meja
 * Host mengisi tanggal + jam mulai dan menyusun segmen. Server menghitung selesaiRencana.
 * Tanpa rundown: klien mengirim satu segmen { aktivitas: "belajar_mandiri", durasiRencanaMenit: <durasi pilihan> }.
 */
export const BuatMejaBody = z
  .object({
    mapel: z.string().min(1).max(60),
    topik: z.string().min(1).max(120),
    mulaiRencana: Timestamp,
    segmen: z.array(SegmenRencana).min(1).max(20),
    tempatId: Id, // dari POST /api/places/resolve
    patokanTeks: z.string().max(200).optional(),
    patokanFotoPath: z.string().optional(),
    suasana: z.string().max(60).optional(),
    cohostId: Id.optional(),
    materiRakIds: z.array(Id).max(10).default([]), // item Rak dari Grup yang sama (P1)
  })
  .refine((b) => totalMenit(b.segmen) <= MAKS_TOTAL_MENIT, {
    message: "INVALID_TIME_RANGE",
    path: ["segmen"],
  })
  .refine((b) => b.segmen.every(topikChallengeTerisi), { message: "TOPIK_CHALLENGE_WAJIB", path: ["segmen"] });
export type BuatMejaBody = z.infer<typeof BuatMejaBody>;

/** PATCH /api/meja/:id — hanya saat status terjadwal. Mengirim `segmen` = mengganti seluruh rundown. */
export const UbahMejaBody = z.object({
  mapel: z.string().min(1).max(60).optional(),
  topik: z.string().min(1).max(120).optional(),
  mulaiRencana: Timestamp.optional(),
  segmen: z.array(SegmenRencana).min(1).max(20).optional(),
  tempatId: Id.optional(),
  patokanTeks: z.string().max(200).nullable().optional(),
  patokanFotoPath: z.string().nullable().optional(),
  suasana: z.string().max(60).nullable().optional(),
  cohostId: Id.nullable().optional(),
  /** Mengganti seluruh daftar materi Meja. */
  materiRakIds: z.array(Id).max(10).optional(),
})
  .refine((b) => !b.segmen || totalMenit(b.segmen) <= MAKS_TOTAL_MENIT, { message: "INVALID_TIME_RANGE", path: ["segmen"] })
  .refine((b) => !b.segmen || b.segmen.every(topikChallengeTerisi), { message: "TOPIK_CHALLENGE_WAJIB", path: ["segmen"] });
export type UbahMejaBody = z.infer<typeof UbahMejaBody>;

/** Foto patokan: gambar JPG/PNG/WebP maks. 2 MB, disimpan di bucket privat Storage `patokan-meja`. */
export const PATOKAN_MAKS_BYTE = 2 * 1024 * 1024;
export const PATOKAN_TIPE = ["image/jpeg", "image/png", "image/webp"] as const;

/** POST /api/groups/:id/meja/patokan-upload-url — signed upload URL; `path` lalu dikirim sebagai patokanFotoPath. */
export const PatokanUploadBody = z.object({ mime: z.string().min(1), ukuran: z.number().int().positive() });
export type PatokanUploadBody = z.infer<typeof PatokanUploadBody>;
export const PatokanUploadRespons = z.object({ path: z.string(), token: z.string() });
export type PatokanUploadRespons = z.infer<typeof PatokanUploadRespons>;

export const BatalMejaBody = z.object({ alasan: z.string().max(200).optional() });

/** POST /api/meja/:id/segmen — Host menambah satu segmen di akhir, boleh saat Meja berjalan. */
export const TambahSegmenBody = SegmenRencana.refine(topikChallengeTerisi, { message: "TOPIK_CHALLENGE_WAJIB", path: ["topik"] });

/** POST /api/meja/:id/segmen/:segmenId/lewati — tandai segmen yang BELUM berjalan sebagai dilewati. */
export const LewatiSegmenRespons = z.object({ segmen: z.array(Segmen) });
export type LewatiSegmenRespons = z.infer<typeof LewatiSegmenRespons>;

// ---------- Check-in & jam ----------

/** GET /api/meja/:id/qr (Host/co-host). Isi QR = token saja. Minta ulang sebelum berlakuSampai. */
export const QrRespons = z.object({ token: z.string(), berlakuSampai: Timestamp });
export type QrRespons = z.infer<typeof QrRespons>;

/** POST /api/meja/:id/checkin */
export const CheckinBody = z.object({ token: z.string().min(10) });
export const CheckinRespons = z.object({ saya: SayaDiMeja, jam: JamMeja });
export type CheckinRespons = z.infer<typeof CheckinRespons>;

/**
 * POST /api/meja/:id/clock (Host/co-host)
 * - mulai: segmen pertama yang tidak dilewati mulai berjalan
 * - berikutnya: segmen aktif selesai, segmen berikutnya mulai; jika tidak ada lagi → Meja selesai
 * - jeda / lanjut: istirahat mendadak di luar rundown
 * - selesai: akhiri Meja sekarang
 */
export const JamBody = z.object({ aksi: AksiJamMeja });
export const JamRespons = z.object({ jam: JamMeja, segmen: z.array(Segmen) });
export type JamRespons = z.infer<typeof JamRespons>;

/** POST /api/meja/:id/leave (Pulang duluan) */
export const PulangRespons = z.object({ durasiDetik: z.number().int(), sesiId: Id });
export type PulangRespons = z.infer<typeof PulangRespons>;

// ---------- Realtime ----------

/**
 * Event di channel Supabase Realtime `meja:<id>` (Broadcast).
 * Dikirim oleh route handler SETELAH database berhasil di-update.
 */
export const MejaRealtimeEvent = z.discriminatedUnion("tipe", [
  /** Setiap aksi jam (mulai, berikutnya, jeda, lanjut, selesai): kirim jam + seluruh segmen. */
  z.object({ tipe: z.literal("jam"), jam: JamMeja, segmen: z.array(Segmen) }),
  /** Rundown berubah tanpa aksi jam (segmen dilewati atau ditambah). */
  z.object({ tipe: z.literal("segmen"), segmen: z.array(Segmen) }),
  z.object({ tipe: z.literal("checkin"), profil: ProfilRingkas, checkinAt: Timestamp, jumlahHadir: z.number().int() }),
  z.object({ tipe: z.literal("pulang"), profilId: Id, pulangAt: Timestamp }),
  z.object({ tipe: z.literal("dikeluarkan"), profilId: Id }),
  z.object({ tipe: z.literal("dibatalkan"), alasan: z.string().nullable() }),
  /** Selama segmen Quiz berjalan: berapa peserta yang sudah menjawab semua soal (untuk layar Host). */
  z.object({ tipe: z.literal("quiz_progres"), segmenId: Id, selesaiMenjawab: z.number().int(), jumlahHadir: z.number().int() }),
  /** Host pindah slide/soal/pemantik (POST /api/segmen/:segmenId/tampilan); semua layar peserta ikut pindah. */
  z.object({ tipe: z.literal("tampilan"), segmenId: Id, indeks: z.number().int().min(0) }),
  /** Host membuka jawaban satu soal Bedah soal; jawaban ikut dikirim karena sejak saat ini boleh dilihat peserta. */
  z.object({ tipe: z.literal("jawaban_dibuka"), segmenId: Id, itemId: Id, jawaban: z.string() }),
]);
export type MejaRealtimeEvent = z.infer<typeof MejaRealtimeEvent>;

// ---------- Review (P1) ----------

export const SegmenReview = z.object({
  aktivitas: AktivitasRundown,
  catatan: z.string().nullable(),
  rencanaDetik: z.number().int(),
  realitaDetik: z.number().int().nullable(), // null jika dilewati
  status: z.enum(["selesai", "dilewati"]),
});

/** GET /api/meja/:id/review */
export const ReviewMeja = z.object({
  mejaId: Id,
  status: z.enum(["selesai", "dibatalkan"]),
  jumlahHadir: z.number().int(),
  rencanaDetik: z.number().int(),
  realisasiDetik: z.number().int(), // waktu belajar (tanpa istirahat & jeda)
  totalBersamaDetik: z.number().int(), // jumlah waktu semua peserta
  waktuSayaDetik: z.number().int().nullable(), // null jika saya tidak check-in
  perSegmen: z.array(SegmenReview), // grafik "Rencana vs realita per segmen"
  /** Ringkasan tiap segmen Quiz; detail lewat GET /api/segmen/:segmenId/quiz/hasil. */
  quiz: z.array(z.object({ segmenId: Id, totalSoal: z.number().int(), skorSaya: z.number().int().nullable() })),
  pesertaHadir: z.array(ProfilRingkas),
  catatanHost: z.string().nullable(),
  kalimat: z.array(z.object({ profil: ProfilRingkas, kalimat: z.string() })),
  ringkasanAi: z.string().nullable(), // P2
});
export type ReviewMeja = z.infer<typeof ReviewMeja>;

/** PATCH /api/meja/:id/review — Host mengirim catatanHost, peserta mengirim kalimat. */
export const ReviewBody = z.union([
  z.strictObject({ catatanHost: z.string().trim().min(1).max(2000) }),
  z.strictObject({ kalimat: z.string().trim().min(1).max(200) }),
]);

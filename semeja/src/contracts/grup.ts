/** Kontrak Dev 2: Grup, anggota, permintaan gabung, Rak, leaderboard. */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { JenisRak, PeranGrup, StatusPermintaan, VisibilitasGrup } from "./enums";

// ---------- Objek bersama ----------

export const GrupRingkas = z.object({
  id: Id,
  nama: z.string(),
  fotoUrl: z.string().url().nullable(),
  visibilitas: VisibilitasGrup,
  jumlahAnggota: z.number().int(),
});
export type GrupRingkas = z.infer<typeof GrupRingkas>;

/**
 * Status keanggotaan pengguna yang sedang login terhadap satu Grup.
 * DIPAKAI DEV 3 & DEV 4: tampilkan tombol Buka Meja hanya jika bolehBukaMeja = true,
 * dan tampilkan alamat persis hanya jika isAnggota = true.
 */
export const KeanggotaanSaya = z.object({
  isAnggota: z.boolean(),
  peran: PeranGrup.nullable(),
  bolehBukaMeja: z.boolean(), // owner selalu true
  permintaanPending: z.boolean(),
  /** Terisi jika Owner membekukan saya: tidak bisa Gabung Meja, check-in, atau Buka Meja di Grup ini sampai waktu ini. */
  dibekukanSampai: Timestamp.nullable(),
});
export type KeanggotaanSaya = z.infer<typeof KeanggotaanSaya>;

export const GrupDetail = GrupRingkas.extend({
  deskripsi: z.string().nullable(),
  owner: ProfilRingkas,
  inviteCode: z.string().nullable(), // hanya terisi untuk Owner
  saya: KeanggotaanSaya,
  dibuatAt: Timestamp,
});
export type GrupDetail = z.infer<typeof GrupDetail>;

// ---------- Temukan Grup ----------

/** Batas jumlah Grup dalam satu respons Temukan Grup. Daftar ini belum berhalaman. */
export const MAKS_GRUP_TEMUAN = 30;

/**
 * Query `GET /api/groups?discover=1&q=`.
 * `q` opsional: potongan nama Grup (tidak peka huruf besar/kecil). String kosong dianggap tidak ada.
 */
export const TemukanGrupQuery = z.object({
  discover: z.literal("1"),
  q: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((nilai) => nilai || undefined),
});
export type TemukanGrupQuery = z.infer<typeof TemukanGrupQuery>;

/**
 * Satu Grup di daftar Temukan Grup: Grup yang belum saya ikuti.
 * `owner` dan `deskripsi` membantu memilih sebelum membuka detail;
 * `permintaanPending` = saya sudah minta gabung (Grup privat) dan masih menunggu Owner.
 */
export const GrupTemuan = GrupRingkas.extend({
  deskripsi: z.string().nullable(),
  owner: ProfilRingkas,
  permintaanPending: z.boolean(),
});
export type GrupTemuan = z.infer<typeof GrupTemuan>;

export const Anggota = z.object({
  profil: ProfilRingkas,
  peran: PeranGrup,
  bolehBukaMeja: z.boolean(),
  joinedAt: Timestamp,
});

// ---------- Body ----------

export const BuatGrupBody = z.object({
  nama: z.string().min(3).max(60),
  deskripsi: z.string().max(300).optional(),
  fotoPath: z.string().optional(), // path Supabase Storage
  visibilitas: VisibilitasGrup,
});
export const UbahGrupBody = BuatGrupBody.partial();

export const GabungKodeBody = z.object({ code: z.string().min(6).max(32) });
export const UndanganGrup = GrupRingkas.pick({ id: true, nama: true, visibilitas: true })
  .extend({ isAnggota: z.boolean() });
export type UndanganGrup = z.infer<typeof UndanganGrup>;

export const PermintaanBody = z.object({ pesan: z.string().min(1).max(300) });
export const PutuskanPermintaanBody = z.object({ status: z.enum(["diterima", "ditolak"]) });
export const TambahAnggotaBody = z.object({ username: z.string() });
export const UbahAnggotaBody = z.object({ bolehBukaMeja: z.boolean() });

export const Permintaan = z.object({
  id: Id,
  profil: ProfilRingkas,
  pesan: z.string(),
  status: StatusPermintaan,
  dibuatAt: Timestamp,
});

// ---------- Rak ----------

export const RAK_MAKS_BYTE = 10 * 1024 * 1024;
export const RAK_MIME_DIIZINKAN = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const RakItem = z.object({
  id: Id,
  jenis: JenisRak,
  judul: z.string(),
  url: z.string().url().nullable(), // jenis link
  fileUrl: z.string().url().nullable(), // jenis file: signed URL berumur pendek
  mime: z.string().nullable(),
  ukuranByte: z.number().int().nullable(),
  uploader: ProfilRingkas,
  dibuatAt: Timestamp,
});

/** Versi ringkas item Rak, dipakai sebagai Materi Meja (DIPAKAI DEV 3). */
export const RakItemRingkas = RakItem.pick({ id: true, jenis: true, judul: true, url: true, fileUrl: true, mime: true });
export type RakItemRingkas = z.infer<typeof RakItemRingkas>;

export const TambahLinkBody = z.object({ jenis: z.literal("link"), judul: z.string().min(1).max(100), url: z.string().url() });
export const MintaUploadBody = z.object({
  namaFile: z.string().min(1).max(200),
  mime: z.enum(RAK_MIME_DIIZINKAN),
  ukuran: z.number().int().positive().max(RAK_MAKS_BYTE),
});
export const MintaUploadRespons = z.object({ uploadUrl: z.string().url(), storagePath: z.string() });
export const CatatFileBody = z.object({
  judul: z.string().min(1).max(100),
  storagePath: z.string(),
  ukuran: z.number().int().positive().max(RAK_MAKS_BYTE),
  mime: z.enum(RAK_MIME_DIIZINKAN),
});

// ---------- Leaderboard ----------

export const LeaderboardQuery = z.object({ range: z.enum(["week", "all"]).default("week") });
export const BarisLeaderboard = z.object({
  peringkat: z.number().int(),
  profil: ProfilRingkas,
  detik: z.number().int(),
  jumlahMeja: z.number().int(),
  isSaya: z.boolean(),
});
export const Leaderboard = z.object({
  range: z.enum(["week", "all"]),
  mulai: Timestamp.nullable(), // Senin 00:00 WIB untuk week; null untuk all
  baris: z.array(BarisLeaderboard),
});

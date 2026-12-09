/** Kontrak Dev 1: akun, profil, topik, sesi solo, statistik. */
import { z } from "zod";
import { DateOnly, Id, Timestamp } from "./common";
import { ModeTimer, SumberSesi } from "./enums";

// ---------- Objek bersama ----------

export const Minat = z.object({ id: Id, nama: z.string() });

/** Profil yang boleh dilihat orang lain (TANPA tanggal lahir). Dipakai di semua daftar anggota/peserta. */
export const ProfilRingkas = z.object({
  id: Id,
  username: z.string(),
  nama: z.string(),
});
export type ProfilRingkas = z.infer<typeof ProfilRingkas>;

export const ProfilPublik = ProfilRingkas.extend({
  bio: z.string().nullable(),
  pendidikan: z.string().nullable(),
  minat: z.array(Minat),
});

/** Profil milik sendiri (GET /api/me). */
export const ProfilSaya = ProfilPublik.extend({
  tanggalLahir: DateOnly,
  grup: z.array(z.object({ id: Id, nama: z.string() })),
});
export type ProfilSaya = z.infer<typeof ProfilSaya>;

// ---------- Body ----------

export const Username = z
  .string()
  .min(3)
  .max(20)
  .regex(/^[a-z0-9_.]+$/, "huruf kecil, angka, titik, garis bawah");

/** POST /api/profile — dipanggil setelah supabase.auth.signUp. */
export const BuatProfilBody = z.object({
  nama: z.string().trim().min(1).max(60),
  username: Username,
  tanggalLahir: z.iso.date().refine((tanggal) => !tanggal.startsWith("0000-"), "Tanggal lahir tidak valid"),
  pendidikan: z.string().max(60).optional(),
  bio: z.string().max(160).optional(),
  minatIds: z.array(Id).min(1),
});
export type BuatProfilBody = z.infer<typeof BuatProfilBody>;

/** PATCH /api/me */
export const UbahProfilBody = BuatProfilBody.pick({ nama: true, pendidikan: true, bio: true, minatIds: true }).partial();

// ---------- Topik ----------

export const Topik = z.object({
  id: Id,
  nama: z.string(),
  warna: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  urutan: z.number().int(),
});
export type Topik = z.infer<typeof Topik>;

export const BuatTopikBody = z.object({ nama: z.string().trim().min(1).max(40), warna: Topik.shape.warna.optional() });
export const UbahTopikBody = z.object({
  nama: BuatTopikBody.shape.nama.optional(),
  warna: Topik.shape.warna.optional(),
  urutan: z.number().int().optional(),
});

// ---------- Sesi ----------

/** POST /api/sessions — mulai sesi solo. */
export const MulaiSesiBody = z.object({
  topicId: Id,
  mode: ModeTimer,
  durasiRencanaMenit: z.number().int().min(1).max(600),
});

export const Sesi = z.object({
  id: Id,
  sumber: SumberSesi,
  topicId: Id.nullable(),
  mejaId: Id.nullable(),
  mode: ModeTimer.nullable(),
  durasiRencanaMenit: z.number().int().nullable(),
  mulaiAt: Timestamp,
  selesaiAt: Timestamp.nullable(), // null = masih berjalan
  durasiDetik: z.number().int().nullable(),
});
export type Sesi = z.infer<typeof Sesi>;

// ---------- Statistik ----------

/** GET /api/stats?range=week&date=2026-12-06 */
export const StatistikQuery = z.object({
  range: z.enum(["day", "week", "month"]),
  date: z.iso.date(),
});

export const Statistik = z.object({
  range: z.enum(["day", "week", "month"]),
  mulai: DateOnly,
  akhir: DateOnly,
  totalDetik: z.number().int(),
  soloDetik: z.number().int(),
  mejaDetik: z.number().int(),
  perHari: z.array(z.object({ tanggal: DateOnly, soloDetik: z.number().int(), mejaDetik: z.number().int() })),
  perTopik: z.array(z.object({ topicId: Id.nullable(), nama: z.string(), detik: z.number().int(), sumber: SumberSesi })),
});
export type Statistik = z.infer<typeof Statistik>;

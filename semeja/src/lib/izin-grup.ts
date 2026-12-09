/**
 * Helper izin Grup (Dev 2). Server-only.
 *
 * Sequelize melewati RLS (ADR-0014), jadi setiap API route wajib mengecek izin sendiri
 * lewat helper di file ini. Dipakai juga oleh Dev 3, Dev 4, dan Dev 5.
 *
 * Aturan pembekuan (ADR-0012): pengguna yang dibekukan TETAP anggota dan masih boleh
 * melihat Grup & Rak. Pembekuan hanya menolak Gabung Meja, check-in, dan Buka Meja
 * di Grup itu (403 FROZEN_IN_GROUP).
 *
 * Pembekuan dicek berdasarkan (grup, pengguna), BUKAN dari baris keanggotaan. Jadi pengguna
 * yang keluar dari Grup lalu gabung Meja di Grup publik (otomatis jadi anggota lagi)
 * tetap tertahan pembekuannya.
 */
import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { Id } from "@/contracts";
import { HttpError } from "./api";
import { sequelize } from "./db";

/** Keanggotaan satu pengguna di satu Grup, hasil {@link ambilKeanggotaan}. */
export type Keanggotaan = {
  peran: "owner" | "anggota";
  bolehBukaMeja: boolean;
  /** `max(sampai)` pembekuan yang belum dibatalkan; bisa saja sudah lewat. Cek dengan {@link sedangDibekukan}. */
  dibekukanSampai: Date | null;
};

/** Hasil {@link wajibBolehIkutMeja}: data yang dibutuhkan route gabung Meja / check-in. */
export type IzinIkutMeja = {
  grupId: string;
  /** Keanggotaan saat ini; `null` jika belum anggota (hanya mungkin di Grup publik). */
  keanggotaan: Keanggotaan | null;
  /**
   * `true` jika pengguna belum anggota Grup publik. Route WAJIB menambahkan baris
   * `grup_anggota` (peran `anggota`, `boleh_buka_meja` false) di transaksi yang sama
   * dengan insert `meja_peserta`.
   */
  perluGabungGrup: boolean;
};

// ---------- Fungsi murni (tanpa database) ----------

/**
 * Apakah waktu pembekuan masih aktif pada `now`.
 * Pembekuan yang sudah lewat (`sampai <= now`) tidak dihitung; yang dibatalkan
 * sudah tersaring di query (dibatalkan_at is null).
 * @returns true jika `sampai` terisi dan masih di masa depan.
 */
export function pembekuanAktif(sampai: Date | null, now: Date = new Date()): boolean {
  return sampai !== null && sampai.getTime() > now.getTime();
}

/** Versi {@link pembekuanAktif} untuk objek keanggotaan. */
export function sedangDibekukan(k: Keanggotaan, now: Date = new Date()): boolean {
  return pembekuanAktif(k.dibekukanSampai, now);
}

/**
 * Pastikan pengguna anggota Grup.
 * @param k hasil ambilKeanggotaan; `null` berarti bukan anggota.
 * @returns keanggotaan yang sama (sudah pasti tidak null).
 * @throws HttpError NOT_GROUP_MEMBER jika bukan anggota.
 */
export function cekAnggota(k: Keanggotaan | null): Keanggotaan {
  if (!k) throw new HttpError("NOT_GROUP_MEMBER");
  return k;
}

/**
 * Pastikan pengguna Owner Grup.
 * @throws HttpError NOT_GROUP_MEMBER jika bukan anggota, NOT_GROUP_OWNER jika bukan Owner.
 */
export function cekOwner(k: Keanggotaan | null): Keanggotaan {
  const a = cekAnggota(k);
  if (a.peran !== "owner") throw new HttpError("NOT_GROUP_OWNER");
  return a;
}

/**
 * Pastikan pengguna anggota dan tidak sedang dibekukan.
 * @throws HttpError NOT_GROUP_MEMBER, FROZEN_IN_GROUP.
 */
export function cekTidakDibekukan(k: Keanggotaan | null, now: Date = new Date()): Keanggotaan {
  const a = cekAnggota(k);
  if (sedangDibekukan(a, now)) throw new HttpError("FROZEN_IN_GROUP");
  return a;
}

/**
 * Pastikan pengguna boleh membuka Meja di Grup.
 * Urutan cek: anggota → tidak dibekukan (berlaku juga untuk Owner) → Owner selalu boleh,
 * anggota biasa butuh `bolehBukaMeja`.
 * @throws HttpError NOT_GROUP_MEMBER, FROZEN_IN_GROUP, CANNOT_OPEN_MEJA.
 */
export function cekBolehBukaMeja(k: Keanggotaan | null, now: Date = new Date()): Keanggotaan {
  const a = cekTidakDibekukan(k, now);
  if (a.peran === "owner") return a;
  if (!a.bolehBukaMeja) throw new HttpError("CANNOT_OPEN_MEJA");
  return a;
}

/**
 * Pastikan pengguna boleh gabung Meja / check-in di sebuah Grup.
 * Urutan cek:
 * 1. Dibekukan di Grup ini (anggota atau bukan) → FROZEN_IN_GROUP. Dicek pertama supaya
 *    keluar-lalu-gabung-lagi tidak bisa dipakai untuk lolos dari pembekuan.
 * 2. Sudah anggota → boleh.
 * 3. Grup privat dan bukan anggota → NOT_GROUP_MEMBER (harus minta gabung Grup dulu).
 * 4. Grup publik dan bukan anggota → boleh, tapi route harus menjadikannya anggota.
 * @param data visibilitas Grup, keanggotaan (null = bukan anggota), dan pembekuan terakhir.
 * @returns `perluGabungGrup` = true untuk kasus nomor 4.
 * @throws HttpError FROZEN_IN_GROUP, NOT_GROUP_MEMBER.
 */
export function cekBolehIkutMeja(
  data: { visibilitas: "publik" | "privat"; keanggotaan: Keanggotaan | null; dibekukanSampai: Date | null },
  now: Date = new Date(),
): { perluGabungGrup: boolean } {
  if (pembekuanAktif(data.dibekukanSampai, now)) throw new HttpError("FROZEN_IN_GROUP");
  if (data.keanggotaan) return { perluGabungGrup: false };
  if (data.visibilitas === "privat") throw new HttpError("NOT_GROUP_MEMBER");
  return { perluGabungGrup: true };
}

// ---------- Pengambil data (satu-satunya yang menyentuh database) ----------

/** Driver pg biasanya sudah mengembalikan Date untuk timestamptz; tetap dinormalkan untuk jaga-jaga. */
const keDate = (v: Date | string | null): Date | null => (v === null ? null : new Date(v));

/**
 * Id dari URL bisa berisi apa saja. Postgres menolak uuid yang salah format dengan error,
 * yang akan jadi 500 INTERNAL. Dengan cek ini, id salah format diperlakukan sebagai "tidak ada".
 */
const idValid = (id: string): boolean => Id.safeParse(id).success;

/** Bentuk baris mentah dari query keanggotaan (snake_case, sesuai kolom tabel). */
type BarisKeanggotaan = {
  peran: "owner" | "anggota";
  boleh_buka_meja: boolean;
  dibekukan_sampai: Date | string | null;
};

/**
 * Ambil keanggotaan pengguna di satu Grup, sekaligus pembekuan terakhir yang belum dibatalkan.
 * Satu query: baris grup_anggota + subquery max(grup_pembekuan.sampai).
 * Nilai dipasang lewat bind ($1, $2), bukan disusun sebagai string, supaya aman dari SQL injection.
 * @param grupId id Grup (uuid). Format salah dianggap bukan anggota.
 * @param userId id profil (uuid), dari requireUser.
 * @returns keanggotaan (camelCase), atau null jika bukan anggota.
 */
export async function ambilKeanggotaan(grupId: string, userId: string): Promise<Keanggotaan | null> {
  if (!idValid(grupId)) return null;

  const baris = await sequelize.query<BarisKeanggotaan>(
    `select ga.peran,
            ga.boleh_buka_meja,
            (select max(gp.sampai)
               from grup_pembekuan gp
              where gp.grup_id = $1
                and gp.profile_id = $2
                and gp.dibatalkan_at is null) as dibekukan_sampai
       from grup_anggota ga
      where ga.grup_id = $1
        and ga.profile_id = $2`,
    { bind: [grupId, userId], type: QueryTypes.SELECT },
  );

  const b = baris[0];
  if (!b) return null;
  return { peran: b.peran, bolehBukaMeja: b.boleh_buka_meja, dibekukanSampai: keDate(b.dibekukan_sampai) };
}

/** Bentuk baris mentah untuk {@link wajibBolehIkutMeja}: kolom keanggotaan null jika bukan anggota (left join). */
type BarisIkutMeja = {
  grup_id: string;
  visibilitas: "publik" | "privat";
  peran: "owner" | "anggota" | null;
  boleh_buka_meja: boolean | null;
  dibekukan_sampai: Date | string | null;
};

// ---------- Helper untuk API route (dipakai semua dev) ----------

/**
 * Wajib anggota Grup. TIDAK mengecek pembekuan: pengguna yang dibekukan tetap boleh melihat.
 * Dipakai di: lihat Grup, Rak, daftar anggota, leaderboard, materi Meja.
 * @throws HttpError 403 NOT_GROUP_MEMBER.
 */
export async function wajibAnggota(grupId: string, userId: string): Promise<Keanggotaan> {
  return cekAnggota(await ambilKeanggotaan(grupId, userId));
}

/**
 * Wajib Owner Grup.
 * Dipakai di: ubah Grup, kelola anggota & permintaan, laporan Grup
 * (`/api/groups/:id/reports*`), pembekuan (`/api/groups/:id/pembekuan*`).
 * @throws HttpError 403 NOT_GROUP_MEMBER, 403 NOT_GROUP_OWNER.
 */
export async function wajibOwner(grupId: string, userId: string): Promise<Keanggotaan> {
  return cekOwner(await ambilKeanggotaan(grupId, userId));
}

/**
 * Wajib boleh membuka Meja di Grup ini (Owner, atau anggota dengan izin buka Meja), dan tidak dibekukan.
 * Dipakai di: `POST /api/groups/:id/meja`.
 * @throws HttpError 403 NOT_GROUP_MEMBER, 403 FROZEN_IN_GROUP, 403 CANNOT_OPEN_MEJA.
 */
export async function wajibBolehBukaMeja(grupId: string, userId: string): Promise<Keanggotaan> {
  return cekBolehBukaMeja(await ambilKeanggotaan(grupId, userId));
}

/**
 * Wajib boleh gabung Meja / check-in. Mencari Grup pemilik Meja, lalu menerapkan {@link cekBolehIkutMeja}.
 * Dipakai di: `POST /api/meja/:id/join` dan `POST /api/meja/:id/checkin` (check-in tanpa gabung
 * otomatis menggabungkan, jadi aturannya sama).
 * Jika `perluGabungGrup` = true, route menambahkan pengguna ke `grup_anggota` dalam transaksi yang sama.
 * Status Meja (selesai/dibatalkan) dicek oleh route Meja (Dev 3), bukan di sini.
 * @returns grupId, keanggotaan saat ini, dan apakah pengguna perlu dijadikan anggota.
 * @throws HttpError 404 NOT_FOUND (Meja tidak ada), 403 FROZEN_IN_GROUP, 403 NOT_GROUP_MEMBER.
 */
export async function wajibBolehIkutMeja(mejaId: string, userId: string, transaction?: Transaction): Promise<IzinIkutMeja> {
  if (!idValid(mejaId)) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");

  // Satu query: Meja → Grup (visibilitas) + keanggotaan (left join, boleh kosong) + pembekuan
  // per (grup, pengguna) yang tidak bergantung pada keanggotaan.
  const baris = await sequelize.query<BarisIkutMeja>(
    `select m.grup_id,
            g.visibilitas,
            ga.peran,
            ga.boleh_buka_meja,
            (select max(gp.sampai)
               from grup_pembekuan gp
              where gp.grup_id = m.grup_id
                and gp.profile_id = $2
                and gp.dibatalkan_at is null) as dibekukan_sampai
       from meja m
       join grup g on g.id = m.grup_id
       left join grup_anggota ga on ga.grup_id = m.grup_id and ga.profile_id = $2
      where m.id = $1`,
    { bind: [mejaId, userId], type: QueryTypes.SELECT, transaction },
  );

  const b = baris[0];
  if (!b) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");

  const dibekukanSampai = keDate(b.dibekukan_sampai);
  const keanggotaan: Keanggotaan | null =
    b.peran === null ? null : { peran: b.peran, bolehBukaMeja: b.boleh_buka_meja === true, dibekukanSampai };

  const { perluGabungGrup } = cekBolehIkutMeja({ visibilitas: b.visibilitas, keanggotaan, dibekukanSampai });
  return { grupId: b.grup_id, keanggotaan, perluGabungGrup };
}

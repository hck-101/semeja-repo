/**
 * Helper data Grup (Dev 2). Server-only.
 *
 * Berisi query yang dipakai lebih dari satu route `/api/groups/*`, plus pengubah baris
 * database (snake_case) ke bentuk kontrak (camelCase, waktu ISO 8601 UTC).
 * Cek izin TIDAK ada di sini: pakai helper di `izin-grup.ts` dari route.
 */
import "server-only";
import { randomInt } from "node:crypto";
import { QueryTypes, type Transaction } from "sequelize";
import type { z } from "zod";
import {
  Id,
  MAKS_GRUP_TEMUAN,
  type Anggota,
  type GrupDetail,
  type GrupRingkas,
  type GrupTemuan,
  type KeanggotaanSaya,
  type Permintaan,
  type UndanganGrup,
} from "@/contracts";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { ambilKeanggotaan, sedangDibekukan } from "./izin-grup";
import { kirimNotifikasi } from "./notifikasi";

/** Bentuk satu anggota sesuai kontrak `Anggota` (kontrak hanya mengekspor skemanya). */
export type AnggotaData = z.infer<typeof Anggota>;
/** Bentuk satu permintaan gabung sesuai kontrak `Permintaan`. */
export type PermintaanData = z.infer<typeof Permintaan>;

/** Tipe argumen kedua route handler dinamis. Di Next.js versi ini `params` berupa Promise. */
export type KonteksRoute<P extends Record<string, string>> = { params: Promise<P> };

// ---------- Utilitas ----------

/**
 * Pastikan id dari URL berformat uuid. Tanpa cek ini Postgres melempar error format
 * dan respons jadi 500, padahal maksudnya "data tidak ada".
 * @throws HttpError 404 NOT_FOUND.
 */
export function pastikanId(id: string, pesan = "Data tidak ditemukan"): void {
  if (!Id.safeParse(id).success) throw new HttpError("NOT_FOUND", pesan);
}

/** Ubah nilai timestamptz dari driver (Date atau string) ke ISO 8601 UTC sesuai api-contract. */
const keIso = (v: Date | string): string => new Date(v).toISOString();

// Tanpa 0/O dan 1/I/L supaya kode undangan mudah diketik ulang dari chat.
const HURUF_KODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Buat kode undangan acak 8 karakter (masih di dalam batas GabungKodeBody 6–32).
 * Memakai `crypto` agar kode tidak bisa ditebak.
 */
export function buatInviteCode(): string {
  let kode = "";
  for (let i = 0; i < 8; i++) kode += HURUF_KODE[randomInt(HURUF_KODE.length)];
  return kode;
}

// ---------- Keanggotaan saya ----------

/**
 * Status keanggotaan pengguna terhadap satu Grup, bentuk kontrak `KeanggotaanSaya`.
 * Dipakai `GET /api/groups/:id` dan nanti oleh Dev 3 di `MejaDetail.keanggotaan`.
 * @param grupId id Grup. Format salah dianggap bukan anggota.
 * @param userId id profil dari requireUser.
 * @returns isAnggota, peran, bolehBukaMeja (Owner selalu true), permintaanPending,
 *          dibekukanSampai (hanya jika pembekuan masih aktif).
 */
export async function ambilKeanggotaanSaya(grupId: string, userId: string): Promise<KeanggotaanSaya> {
  const k = await ambilKeanggotaan(grupId, userId);

  // Permintaan pending hanya relevan untuk yang belum anggota (alur minta gabung Grup privat).
  let permintaanPending = false;
  if (!k && Id.safeParse(grupId).success) {
    const baris = await sequelize.query<{ ada: boolean }>(
      `select exists (
         select 1 from grup_permintaan
          where grup_id = $1 and profile_id = $2 and status = 'pending'
       ) as ada`,
      { bind: [grupId, userId], type: QueryTypes.SELECT },
    );
    permintaanPending = baris[0]?.ada === true;
  }

  return {
    isAnggota: k !== null,
    peran: k?.peran ?? null,
    // Kontrak: Owner selalu boleh buka Meja, apa pun isi kolom boleh_buka_meja.
    bolehBukaMeja: k ? k.peran === "owner" || k.bolehBukaMeja : false,
    permintaanPending,
    // Kontrak hanya mengisi ini selama pembekuan masih berlaku; yang sudah lewat dikirim null.
    dibekukanSampai: k && k.dibekukanSampai && sedangDibekukan(k) ? keIso(k.dibekukanSampai) : null,
  };
}

// ---------- Grup ----------

/** Baris mentah grup + owner + jumlah anggota. */
type BarisGrup = {
  id: string;
  nama: string;
  deskripsi: string | null;
  foto_path: string | null;
  visibilitas: "publik" | "privat";
  invite_code: string;
  created_at: Date | string;
  jumlah_anggota: number;
  owner_id: string;
  owner_username: string;
  owner_nama: string;
};

const SELECT_GRUP = `
  select g.id, g.nama, g.deskripsi, g.foto_path, g.visibilitas, g.invite_code, g.created_at,
         (select count(*)::int from grup_anggota a where a.grup_id = g.id) as jumlah_anggota,
         p.id as owner_id, p.username as owner_username, p.nama as owner_nama
    from grup g
    join profiles p on p.id = g.owner_id`;

/**
 * Ubah baris grup ke `GrupRingkas`.
 * TODO: `fotoUrl` butuh signed URL Supabase Storage; upload foto belum dikerjakan, jadi selalu null.
 */
function keGrupRingkas(b: BarisGrup): GrupRingkas {
  return { id: b.id, nama: b.nama, fotoUrl: null, visibilitas: b.visibilitas, jumlahAnggota: b.jumlah_anggota };
}

/** Ringkasan undangan untuk Grup yang kodenya cocok, termasuk status keanggotaan pengguna. */
export async function ambilUndanganGrup(code: string, userId: string): Promise<UndanganGrup> {
  const [grup] = await sequelize.query<UndanganGrup>(
    `select g.id, g.nama, g.visibilitas,
            exists (select 1 from grup_anggota a where a.grup_id = g.id and a.profile_id = $2) as "isAnggota"
       from grup g
      where g.invite_code = $1`,
    { bind: [code, userId], type: QueryTypes.SELECT },
  );
  if (!grup) throw new HttpError("INVALID_INVITE_CODE");
  return grup;
}

/**
 * Ambil detail satu Grup untuk pengguna tertentu, bentuk kontrak `GrupDetail`.
 * Non-anggota tetap mendapat detail (dengan `saya.isAnggota = false`) karena dibutuhkan
 * untuk alur minta gabung. `inviteCode` hanya diisi untuk Owner (kontrak).
 * Meja akan datang dan riwayat tidak ikut di sini: diambil terpisah lewat GET /api/groups/:id/meja
 * (`daftarMejaGrup` di meja-grup.ts), supaya respons ubah/gabung Grup tetap ringan.
 * @throws HttpError 404 NOT_FOUND jika Grup tidak ada.
 */
export async function ambilGrupDetail(grupId: string, userId: string): Promise<GrupDetail> {
  pastikanId(grupId, "Grup tidak ditemukan");
  const baris = await sequelize.query<BarisGrup>(`${SELECT_GRUP} where g.id = $1`, {
    bind: [grupId],
    type: QueryTypes.SELECT,
  });
  const b = baris[0];
  if (!b) throw new HttpError("NOT_FOUND", "Grup tidak ditemukan");

  const saya = await ambilKeanggotaanSaya(grupId, userId);
  return {
    ...keGrupRingkas(b),
    deskripsi: b.deskripsi,
    owner: { id: b.owner_id, username: b.owner_username, nama: b.owner_nama },
    inviteCode: saya.peran === "owner" ? b.invite_code : null,
    saya,
    dibuatAt: keIso(b.created_at),
  };
}

/** Daftar Grup yang diikuti pengguna, bentuk `GrupRingkas[]`, yang terakhir diikuti lebih dulu. */
export async function daftarGrupSaya(userId: string): Promise<GrupRingkas[]> {
  const baris = await sequelize.query<BarisGrup>(
    `${SELECT_GRUP}
      join grup_anggota ga on ga.grup_id = g.id and ga.profile_id = $1
     order by ga.joined_at desc`,
    { bind: [userId], type: QueryTypes.SELECT },
  );
  return baris.map(keGrupRingkas);
}

/**
 * Daftar Grup untuk bagian "Temukan grup": Grup publik dan privat yang belum saya ikuti.
 * Grup privat tetap ikut supaya pengguna bisa membuka detailnya lalu minta gabung;
 * alamat Meja tidak ikut di sini, jadi privasi lokasi Grup privat tetap aman.
 * Grup yang Owner-nya saling blokir dengan saya disembunyikan, sama seperti profil publik.
 * @param userId id profil dari requireUser.
 * @param q potongan nama Grup (opsional, tidak peka huruf besar/kecil).
 * @returns Maks. `MAKS_GRUP_TEMUAN` Grup, yang anggotanya paling banyak lebih dulu, lalu yang terbaru.
 */
export async function temukanGrup(userId: string, q?: string): Promise<GrupTemuan[]> {
  // `position(...)` dipakai, bukan `ilike`, supaya `%` dan `_` dari input dibaca apa adanya tanpa escape.
  const baris = await sequelize.query<BarisGrup & { permintaan_pending: boolean }>(
    `select t.*,
            exists (
              select 1 from grup_permintaan gp
               where gp.grup_id = t.id and gp.profile_id = $1 and gp.status = 'pending'
            ) as permintaan_pending
       from (
         ${SELECT_GRUP}
          where not exists (
                  select 1 from grup_anggota ga where ga.grup_id = g.id and ga.profile_id = $1
                )
            and not exists (
                  select 1 from blokir b
                   where (b.pemblokir_id = $1 and b.diblokir_id = g.owner_id)
                      or (b.diblokir_id = $1 and b.pemblokir_id = g.owner_id)
                )
            and ($2::text is null or position(lower($2::text) in lower(g.nama)) > 0)
          order by jumlah_anggota desc, g.created_at desc
          limit $3
       ) t
      order by t.jumlah_anggota desc, t.created_at desc`,
    { bind: [userId, q ?? null, MAKS_GRUP_TEMUAN], type: QueryTypes.SELECT },
  );
  return baris.map((b) => ({
    ...keGrupRingkas(b),
    deskripsi: b.deskripsi,
    owner: { id: b.owner_id, username: b.owner_username, nama: b.owner_nama },
    permintaanPending: b.permintaan_pending,
  }));
}

/** Data dasar Grup yang dibutuhkan untuk aturan gabung. */
export type GrupDasar = { id: string; visibilitas: "publik" | "privat" };

/**
 * Ambil id dan visibilitas Grup.
 * @throws HttpError 404 NOT_FOUND jika Grup tidak ada.
 */
export async function ambilGrupDasar(grupId: string): Promise<GrupDasar> {
  pastikanId(grupId, "Grup tidak ditemukan");
  const baris = await sequelize.query<GrupDasar>("select id, visibilitas from grup where id = $1", {
    bind: [grupId],
    type: QueryTypes.SELECT,
  });
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Grup tidak ditemukan");
  return baris[0];
}

// ---------- Anggota ----------

/**
 * Tambahkan pengguna sebagai anggota biasa.
 * `on conflict do nothing` + cek hasil: aman dari dua request bersamaan, dan
 * pelanggaran PK (sudah anggota) berubah jadi 409, bukan 500.
 * @throws HttpError 409 ALREADY_MEMBER.
 */
export async function tambahAnggota(grupId: string, profileId: string, transaction?: Transaction): Promise<void> {
  const baris = await sequelize.query<{ profile_id: string }>(
    `insert into grup_anggota (grup_id, profile_id, peran)
     values ($1, $2, 'anggota')
     on conflict (grup_id, profile_id) do nothing
     returning profile_id`,
    { bind: [grupId, profileId], type: QueryTypes.SELECT, transaction },
  );
  if (baris.length === 0) throw new HttpError("ALREADY_MEMBER");
}

/** Baris mentah anggota + profil. */
type BarisAnggota = {
  id: string;
  username: string;
  nama: string;
  peran: "owner" | "anggota";
  boleh_buka_meja: boolean;
  joined_at: Date | string;
};

const SELECT_ANGGOTA = `
  select p.id, p.username, p.nama, ga.peran, ga.boleh_buka_meja, ga.joined_at
    from grup_anggota ga
    join profiles p on p.id = ga.profile_id`;

/** Ubah baris anggota ke kontrak `Anggota`. Owner selalu boleh buka Meja (kontrak). */
function keAnggota(b: BarisAnggota): AnggotaData {
  return {
    profil: { id: b.id, username: b.username, nama: b.nama },
    peran: b.peran,
    bolehBukaMeja: b.peran === "owner" || b.boleh_buka_meja,
    joinedAt: keIso(b.joined_at),
  };
}

/** Semua anggota Grup: Owner dulu, lalu urut waktu bergabung. */
export async function daftarAnggota(grupId: string): Promise<AnggotaData[]> {
  const baris = await sequelize.query<BarisAnggota>(
    `${SELECT_ANGGOTA}
      where ga.grup_id = $1
      order by (ga.peran = 'owner') desc, ga.joined_at asc`,
    { bind: [grupId], type: QueryTypes.SELECT },
  );
  return baris.map(keAnggota);
}

/**
 * Satu anggota Grup.
 * @throws HttpError 404 NOT_FOUND jika pengguna bukan anggota Grup ini.
 */
export async function ambilAnggota(grupId: string, profileId: string): Promise<AnggotaData> {
  const baris = await sequelize.query<BarisAnggota>(`${SELECT_ANGGOTA} where ga.grup_id = $1 and ga.profile_id = $2`, {
    bind: [grupId, profileId],
    type: QueryTypes.SELECT,
  });
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Anggota tidak ditemukan");
  return keAnggota(baris[0]);
}

// ---------- Permintaan gabung ----------

/** Baris mentah permintaan + profil pemohon. */
type BarisPermintaan = {
  id: string;
  pesan: string;
  status: "pending" | "diterima" | "ditolak";
  created_at: Date | string;
  profil_id: string;
  username: string;
  nama: string;
};

const SELECT_PERMINTAAN = `
  select gp.id, gp.pesan, gp.status, gp.created_at, p.id as profil_id, p.username, p.nama
    from grup_permintaan gp
    join profiles p on p.id = gp.profile_id`;

/** Ubah baris permintaan ke kontrak `Permintaan`. */
function kePermintaan(b: BarisPermintaan): PermintaanData {
  return {
    id: b.id,
    profil: { id: b.profil_id, username: b.username, nama: b.nama },
    pesan: b.pesan,
    status: b.status,
    dibuatAt: keIso(b.created_at),
  };
}

/** Daftar permintaan gabung satu Grup dengan status tertentu, yang terlama lebih dulu. */
export async function daftarPermintaan(
  grupId: string,
  status: "pending" | "diterima" | "ditolak",
): Promise<PermintaanData[]> {
  const baris = await sequelize.query<BarisPermintaan>(
    `${SELECT_PERMINTAAN} where gp.grup_id = $1 and gp.status = $2 order by gp.created_at asc`,
    { bind: [grupId, status], type: QueryTypes.SELECT },
  );
  return baris.map(kePermintaan);
}

/**
 * Satu permintaan gabung.
 * @throws HttpError 404 NOT_FOUND.
 */
export async function ambilPermintaan(permintaanId: string): Promise<PermintaanData> {
  const baris = await sequelize.query<BarisPermintaan>(`${SELECT_PERMINTAAN} where gp.id = $1`, {
    bind: [permintaanId],
    type: QueryTypes.SELECT,
  });
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Permintaan tidak ditemukan");
  return kePermintaan(baris[0]);
}

/**
 * Kirim notifikasi dari route Grup tanpa membatalkan aksi utamanya.
 * Notifikasi dijalankan di savepoint di dalam `transaction` route: jika gagal (misal data notifikasi
 * tidak lolos validasi kontrak), hanya savepoint yang di-rollback dan aksi utama tetap tersimpan.
 * Polanya sama dengan Dev 3 di `akhir-meja.ts`.
 * @param input Argumen `kirimNotifikasi()`: penerima, aktor, serta jenis + data notifikasi.
 * @param transaction Transaksi route pemicu.
 */
export async function kirimNotifikasiGrup(
  input: Parameters<typeof kirimNotifikasi>[0],
  transaction: Transaction,
): Promise<void> {
  try {
    await sequelize.transaction({ transaction }, (savepoint) => kirimNotifikasi(input, savepoint));
  } catch (e) {
    console.error(`Notifikasi ${input.notifikasi.jenis} gagal dikirim`, e);
  }
}

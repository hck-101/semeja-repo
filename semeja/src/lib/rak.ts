/**
 * Helper data Rak (Dev 2). Server-only.
 *
 * Query `rak_item` + Supabase Storage (bucket privat `rak`): daftar item dengan signed URL,
 * signed upload URL, verifikasi file setelah diunggah, hapus item beserta filenya,
 * dan Materi Meja (tabel `meja_materi`: item Rak yang dilampirkan Host ke Meja).
 * Cek izin TIDAK ada di sini: pakai helper di `izin-grup.ts` dari route.
 */
import "server-only";
import { randomUUID } from "node:crypto";
import { QueryTypes, type Transaction } from "sequelize";
import type { z } from "zod";
import { RAK_MAKS_BYTE, RAK_MIME_DIIZINKAN, type CatatFileBody, type RakItem, type RakItemRingkas } from "@/contracts";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { pastikanId } from "./grup";
import { supabaseAdmin } from "./supabase-admin";

export type RakItemData = z.infer<typeof RakItem>;

/** Bucket Supabase Storage untuk file Rak (dibuat migrasi 20261208190100-create-bucket-rak). Privat: file hanya bisa dibuka lewat signed URL. */
export const RAK_BUCKET = "rak";
/** Umur signed URL untuk membuka file (detik). Pendek supaya link yang tersebar cepat kedaluwarsa. */
const UMUR_URL_DETIK = 60 * 60;

type BarisRak = {
  id: string;
  grup_id: string;
  jenis: "link" | "file";
  judul: string;
  url: string | null;
  storage_path: string | null;
  mime: string | null;
  ukuran_byte: number | null;
  created_at: Date | string;
  uploader_id: string;
  uploader_username: string;
  uploader_nama: string;
};

const SELECT_RAK = `
  select r.id, r.grup_id, r.jenis, r.judul, r.url, r.storage_path, r.mime, r.ukuran_byte, r.created_at,
         p.id as uploader_id, p.username as uploader_username, p.nama as uploader_nama
    from rak_item r
    join profiles p on p.id = r.uploader_id`;

/**
 * Buat signed URL baca untuk banyak path sekaligus (satu request ke Storage).
 * Path yang gagal (misal file sudah hilang dari Storage) mendapat null, bukan error,
 * supaya satu file rusak tidak menggagalkan seluruh daftar Rak.
 */
async function signedUrlBaca(paths: string[]): Promise<Map<string, string>> {
  const hasil = new Map<string, string>();
  if (paths.length === 0) return hasil;
  const { data, error } = await supabaseAdmin.storage.from(RAK_BUCKET).createSignedUrls(paths, UMUR_URL_DETIK);
  if (error) {
    console.error("Signed URL Rak gagal dibuat", error);
    return hasil;
  }
  for (const item of data) if (item.path && item.signedUrl) hasil.set(item.path, item.signedUrl);
  return hasil;
}

/** Ubah baris DB ke kontrak `RakItem`, dengan signed URL dari `urlFile` untuk jenis file. */
function keRakItem(b: BarisRak, urlFile: Map<string, string>): RakItemData {
  return {
    id: b.id,
    jenis: b.jenis,
    judul: b.judul,
    url: b.url,
    fileUrl: b.storage_path ? urlFile.get(b.storage_path) ?? null : null,
    mime: b.mime,
    ukuranByte: b.ukuran_byte,
    uploader: { id: b.uploader_id, username: b.uploader_username, nama: b.uploader_nama },
    dibuatAt: new Date(b.created_at).toISOString(),
  };
}

/** Ubah beberapa baris sekaligus supaya signed URL dibuat dalam satu request. */
async function keDaftarRakItem(baris: BarisRak[]): Promise<RakItemData[]> {
  const urlFile = await signedUrlBaca(baris.flatMap(b => (b.storage_path ? [b.storage_path] : [])));
  return baris.map(b => keRakItem(b, urlFile));
}

/** Semua item Rak satu Grup, terbaru lebih dulu. */
export async function daftarRak(grupId: string): Promise<RakItemData[]> {
  const baris = await sequelize.query<BarisRak>(`${SELECT_RAK} where r.grup_id = $1 order by r.created_at desc`, {
    bind: [grupId],
    type: QueryTypes.SELECT,
  });
  return keDaftarRakItem(baris);
}

/**
 * Satu item Rak beserta grup_id dan pemiliknya, untuk cek izin sebelum menghapus.
 * @throws HttpError 404 NOT_FOUND.
 */
export async function ambilRakDasar(itemId: string): Promise<{ grupId: string; uploaderId: string; storagePath: string | null }> {
  pastikanId(itemId, "Materi tidak ditemukan");
  const [b] = await sequelize.query<{ grup_id: string; uploader_id: string; storage_path: string | null }>(
    "select grup_id, uploader_id, storage_path from rak_item where id = $1",
    { bind: [itemId], type: QueryTypes.SELECT },
  );
  if (!b) throw new HttpError("NOT_FOUND", "Materi tidak ditemukan");
  return { grupId: b.grup_id, uploaderId: b.uploader_id, storagePath: b.storage_path };
}

/** Ambil satu item Rak dalam bentuk kontrak (setelah insert). */
async function ambilRakItem(itemId: string): Promise<RakItemData> {
  const baris = await sequelize.query<BarisRak>(`${SELECT_RAK} where r.id = $1`, {
    bind: [itemId],
    type: QueryTypes.SELECT,
  });
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Materi tidak ditemukan");
  return (await keDaftarRakItem(baris))[0];
}

/**
 * Simpan item Rak jenis link.
 * Hanya http/https: `z.string().url()` juga menerima `javascript:`, yang berbahaya saat dipasang di href.
 * @throws HttpError 400 VALIDATION_FAILED jika skema URL bukan http/https.
 */
export async function tambahLinkRak(grupId: string, uploaderId: string, judul: string, url: string): Promise<RakItemData> {
  const protokol = new URL(url).protocol;
  if (protokol !== "http:" && protokol !== "https:") {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { url: "Tautan harus diawali http:// atau https://" });
  }
  const [b] = await sequelize.query<{ id: string }>(
    `insert into rak_item (grup_id, uploader_id, jenis, judul, url)
     values ($1, $2, 'link', $3, $4) returning id`,
    { bind: [grupId, uploaderId, judul.trim(), url], type: QueryTypes.SELECT },
  );
  return ambilRakItem(b.id);
}

/**
 * Prefix folder Storage milik satu pengguna di satu Grup: `<grupId>/<userId>/`.
 * Dipakai saat membuat path dan saat mencatat file, supaya pengguna tidak bisa mencatat file orang lain.
 */
const prefixUpload = (grupId: string, userId: string) => `${grupId}/${userId}/`;

/**
 * Buat signed upload URL untuk satu file baru. Nama file disaring ke karakter aman
 * dan diberi UUID supaya unik (upload dengan nama sama tidak saling menimpa).
 * @returns `uploadUrl` untuk upload dari browser, dan `storagePath` untuk dicatat setelahnya.
 */
export async function buatUploadUrlRak(grupId: string, userId: string, namaFile: string): Promise<{ uploadUrl: string; storagePath: string }> {
  const namaAman = namaFile.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-80) || "file";
  const storagePath = `${prefixUpload(grupId, userId)}${randomUUID()}-${namaAman}`;
  const { data, error } = await supabaseAdmin.storage.from(RAK_BUCKET).createSignedUploadUrl(storagePath);
  if (error || !data) {
    console.error("Tautan unggah bertanda tangan Rak gagal dibuat", error);
    throw new HttpError("INTERNAL", "Pengunggahan belum dapat dimulai. Coba lagi.");
  }
  return { uploadUrl: data.signedUrl, storagePath };
}

/**
 * Catat file yang sudah selesai diunggah ke Rak.
 * Ukuran dan tipe dicek ulang dari metadata Storage, bukan hanya dari body,
 * karena signed upload URL tidak membatasi isi yang benar-benar dikirim browser.
 * File yang melanggar dihapus dari Storage supaya tidak menumpuk.
 * @throws HttpError 403 FORBIDDEN (path bukan milik pengguna), 404 NOT_FOUND (file belum ada),
 *   422 FILE_TOO_LARGE / FILE_TYPE_NOT_ALLOWED.
 */
export async function catatFileRak(
  grupId: string,
  userId: string,
  body: z.infer<typeof CatatFileBody>,
): Promise<RakItemData> {
  if (!body.storagePath.startsWith(prefixUpload(grupId, userId)) || body.storagePath.includes("..")) {
    throw new HttpError("FORBIDDEN", "Berkas ini bukan unggahan Anda");
  }

  const storage = supabaseAdmin.storage.from(RAK_BUCKET);
  const { data: info, error } = await storage.info(body.storagePath);
  if (error || !info) throw new HttpError("NOT_FOUND", "Berkas belum selesai diunggah");

  const ukuran = info.size ?? body.ukuran;
  const mime = info.contentType ?? body.mime;
  if (ukuran > RAK_MAKS_BYTE || !(RAK_MIME_DIIZINKAN as readonly string[]).includes(mime)) {
    await storage.remove([body.storagePath]);
    throw new HttpError(ukuran > RAK_MAKS_BYTE ? "FILE_TOO_LARGE" : "FILE_TYPE_NOT_ALLOWED");
  }

  // on conflict: path yang sama dicatat dua kali (misal tombol ditekan ulang) tidak membuat item ganda.
  const [b] = await sequelize.query<{ id: string }>(
    `insert into rak_item (grup_id, uploader_id, jenis, judul, storage_path, mime, ukuran_byte)
     values ($1, $2, 'file', $3, $4, $5, $6)
     on conflict (storage_path) where storage_path is not null do nothing
     returning id`,
    { bind: [grupId, userId, body.judul.trim(), body.storagePath, mime, ukuran], type: QueryTypes.SELECT },
  );
  if (!b) throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { storagePath: "Berkas ini sudah ada di Rak" });
  return ambilRakItem(b.id);
}

/**
 * Hapus item Rak, lalu filenya dari Storage (jika jenis file).
 * Baris DB dihapus dulu: jika penghapusan file gagal, yang tersisa hanya file yatim di Storage,
 * bukan item Rak yang menunjuk ke file yang sudah hilang.
 */
export async function hapusRakItem(itemId: string, storagePath: string | null): Promise<void> {
  await sequelize.transaction(async (transaction) => {
    await sequelize.query("delete from rak_item where id = $1", { bind: [itemId], transaction });
    // Laporan terbuka atas item ini ikut ditutup: kontennya sudah hilang, dan daftar laporan Owner
    // hanya menampilkan laporan yang targetnya masih ada (src/lib/moderasi-grup.ts).
    await sequelize.query(
      `update laporan set status = 'selesai', tindakan = 'hapus_konten'
        where target_jenis = 'rak_item' and target_id = $1 and status <> 'selesai'`,
      { bind: [itemId], transaction },
    );
  });
  await hapusFileRak(storagePath);
}

/**
 * Hapus file Rak dari Storage (best effort). Panggil SETELAH baris `rak_item` terhapus
 * (dan transaksinya commit), supaya rollback tidak meninggalkan item yang filenya sudah hilang.
 */
export async function hapusFileRak(storagePath: string | null): Promise<void> {
  if (!storagePath) return;
  const { error } = await supabaseAdmin.storage.from(RAK_BUCKET).remove([storagePath]);
  if (error) console.error(`Berkas Rak ${storagePath} gagal dihapus dari Storage`, error);
}

// ---------- Materi Meja (US-25) ----------

/**
 * Pastikan daftar item Rak boleh dilampirkan ke Meja di Grup ini: tidak ada yang dobel,
 * dan semuanya ada di Rak Grup yang sama dengan Meja (ERD: meja_materi).
 * Dipanggil sebelum transaksi supaya koneksi pool tidak tertahan saat validasi.
 * @throws HttpError 400 VALIDATION_FAILED dengan field `materiRakIds`.
 */
export async function cekMateriRak(grupId: string, rakItemIds: string[]): Promise<void> {
  if (rakItemIds.length === 0) return;
  const gagal = (pesan: string) => new HttpError("VALIDATION_FAILED", pesan, { materiRakIds: pesan });
  if (new Set(rakItemIds).size !== rakItemIds.length) throw gagal("Materi yang sama dipilih lebih dari sekali");
  const [b] = await sequelize.query<{ n: number }>(
    "select count(*)::int as n from rak_item where grup_id = $1 and id = any($2::uuid[])",
    { bind: [grupId, rakItemIds], type: QueryTypes.SELECT },
  );
  if (b.n !== rakItemIds.length) throw gagal("Materi harus dipilih dari Rak Grup ini");
}

/**
 * Ganti seluruh lampiran materi satu Meja sesuai urutan `rakItemIds` (kontrak: materiRakIds mengganti semua).
 * Harus dipanggil di dalam transaksi buat/ubah Meja, setelah `cekMateriRak`.
 */
export async function gantiMateriMeja(mejaId: string, rakItemIds: string[], transaction: Transaction): Promise<void> {
  await sequelize.query("delete from meja_materi where meja_id = $1", { bind: [mejaId], transaction });
  if (rakItemIds.length === 0) return;
  // unnest ... with ordinality: urutan mengikuti posisi id di array, dalam satu insert.
  await sequelize.query(
    `insert into meja_materi (meja_id, rak_item_id, urutan)
     select $1, x.id, x.urutan from unnest($2::uuid[]) with ordinality as x(id, urutan)`,
    { bind: [mejaId, rakItemIds], transaction },
  );
}

/**
 * Materi yang dilampirkan ke satu Meja, berurutan, dalam bentuk `RakItemRingkas` (dengan signed URL file).
 * Cek "hanya anggota Grup" dilakukan pemanggil (ambilMejaDetail).
 */
export async function daftarMateriMeja(mejaId: string): Promise<RakItemRingkas[]> {
  const baris = await sequelize.query<BarisRak>(
    `${SELECT_RAK} join meja_materi mm on mm.rak_item_id = r.id where mm.meja_id = $1 order by mm.urutan`,
    { bind: [mejaId], type: QueryTypes.SELECT },
  );
  const items = await keDaftarRakItem(baris);
  return items.map(({ id, jenis, judul, url, fileUrl, mime }) => ({ id, jenis, judul, url, fileUrl, mime }));
}

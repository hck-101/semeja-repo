/**
 * Pemanggil API Grup dari browser (Dev 2). Client-only.
 *
 * Membungkus `requestMeja()` supaya setiap layar Grup memakai path, method, dan skema respons
 * yang sama dengan kontrak `@/contracts/grup` dan `@/contracts/moderasi` (laporan & pembekuan untuk Owner),
 * plus pesan error yang ramah untuk pengguna.
 */
"use client";

import { z } from "zod";
import { ApiError, page, type ErrorCode } from "@/contracts/common";
import {
  Anggota, GrupDetail, GrupTemuan, Leaderboard, MintaUploadRespons, Permintaan, RakItem, UndanganGrup,
  type BuatGrupBody, type RAK_MIME_DIIZINKAN,
} from "@/contracts/grup";
import type { StatusLaporan } from "@/contracts/enums";
import { MejaGrup } from "@/contracts/meja";
import { LaporanUntukOwner, Pembekuan, type TindakLaporanBody } from "@/contracts/moderasi";
import { MejaApiError, pesanGagal, requestMeja } from "./meja-client";
import { supabase } from "./supabase";

export type AnggotaGrup = z.infer<typeof Anggota>;
export type PermintaanGabung = z.infer<typeof Permintaan>;
export type RakItemGrup = z.infer<typeof RakItem>;
type RakMime = (typeof RAK_MIME_DIIZINKAN)[number];

/** Nama bucket Storage untuk Rak; harus sama dengan `RAK_BUCKET` di `src/lib/rak.ts` (server-only). */
const RAK_BUCKET = "rak";
type UbahGrupInput = Partial<z.infer<typeof BuatGrupBody>>;

// Server mengirim kode error apa adanya sebagai pesan (misal "ALREADY_MEMBER"),
// jadi kode khusus Grup diterjemahkan di sini sebelum ditampilkan.
const pesanKode: Partial<Record<ErrorCode, string>> = {
  NOT_FOUND: "Data tidak ditemukan. Mungkin sudah dihapus.",
  NOT_GROUP_MEMBER: "Anda belum menjadi anggota grup ini.",
  NOT_GROUP_OWNER: "Hanya pemilik grup yang dapat melakukan ini.",
  ALREADY_MEMBER: "Sudah menjadi anggota grup ini.",
  GROUP_IS_PRIVATE: "Grup ini privat. Kirim permintaan bergabung atau gunakan kode undangan.",
  REQUEST_ALREADY_PENDING: "Permintaan Anda masih menunggu keputusan pemilik.",
  INVALID_INVITE_CODE: "Kode undangan tidak ditemukan. Periksa lagi kodenya.",
  FILE_TOO_LARGE: "Ukuran berkas melebihi 10 MB.",
  FILE_TYPE_NOT_ALLOWED: "Jenis berkas tidak didukung. Gunakan PDF, gambar, atau dokumen.",
};

/**
 * Ubah error dari API Grup menjadi kalimat untuk pengguna.
 * @param e Error yang ditangkap dari fungsi di file ini.
 * @returns Pesan dalam Bahasa Indonesia.
 */
export function pesanGagalGrup(e: unknown): string {
  if (e instanceof MejaApiError && e.code !== "NETWORK") {
    const pesan = pesanKode[e.code];
    // Pesan dari server dipakai jika bukan sekadar kode (misal "Username tidak ditemukan").
    if (pesan && e.message === e.code) return pesan;
  }
  return pesanGagal(e);
}

/** Opsi bersama: token login dan sinyal batal untuk fetch yang dipicu `useEffect`. */
type Opsi = { token: string; signal?: AbortSignal };

/** GET /api/groups/:id → detail Grup + status keanggotaan saya. */
export function ambilGrup(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}`, GrupDetail, { token, signal });
}

/**
 * GET /api/groups?discover=1&q= → Grup yang belum saya ikuti, untuk bagian "Temukan grup".
 * @param q Potongan nama Grup; kosong = tanpa pencarian.
 */
export function temukanGrupApi(q: string, { token, signal }: Opsi) {
  const query = new URLSearchParams({ discover: "1" });
  if (q.trim()) query.set("q", q.trim());
  return requestMeja(`/api/groups?${query}`, z.array(GrupTemuan), { token, signal });
}

/** PATCH /api/groups/:id → simpan pengaturan Grup (hanya Owner). */
export function ubahGrup(grupId: string, input: UbahGrupInput, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}`, GrupDetail, { token, method: "PATCH", body: input });
}

/** POST /api/groups/:id/join → gabung langsung ke Grup publik. */
export function gabungGrup(grupId: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/join`, GrupDetail, { token, method: "POST" });
}

/** POST /api/groups/join-by-code → gabung lewat kode undangan (Grup privat pun langsung masuk). */
export function gabungLewatKode(code: string, { token }: Opsi) {
  return requestMeja("/api/groups/join-by-code", GrupDetail, { token, method: "POST", body: { code } });
}

export function ambilUndanganGrupApi(code: string, { token, signal }: Opsi) {
  return requestMeja("/api/groups/invite-preview", UndanganGrup, { token, signal, method: "POST", body: { code } });
}

export function tautanUndanganGrup(kode: string) {
  return `/grup?undangan=${encodeURIComponent(kode)}`;
}

/** POST /api/groups/:id/requests → kirim permintaan gabung Grup privat. */
export function kirimPermintaan(grupId: string, pesan: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/requests`, Permintaan, { token, method: "POST", body: { pesan } });
}

/** GET /api/groups/:id/requests?status=pending → permintaan yang menunggu (hanya Owner). */
export function daftarPermintaanPending(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/requests?status=pending`, z.array(Permintaan), { token, signal });
}

/** PATCH /api/groups/:id/requests/:reqId → Owner menerima atau menolak permintaan. */
export function putuskanPermintaan(grupId: string, reqId: string, status: "diterima" | "ditolak", { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/requests/${reqId}`, Permintaan, { token, method: "PATCH", body: { status } });
}

/** GET /api/groups/:id/members → daftar anggota + peran + izin buka Meja. */
export function daftarAnggotaGrup(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/members`, z.array(Anggota), { token, signal });
}

/** POST /api/groups/:id/members → Owner menambah anggota lewat username. */
export function tambahAnggotaGrup(grupId: string, username: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/members`, Anggota, { token, method: "POST", body: { username } });
}

/** PATCH /api/groups/:id/members/:userId → Owner memberi/mencabut izin buka Meja. */
export function ubahIzinBukaMeja(grupId: string, userId: string, bolehBukaMeja: boolean, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/members/${userId}`, Anggota, { token, method: "PATCH", body: { bolehBukaMeja } });
}

/** DELETE /api/groups/:id/members/:userId → Owner mengeluarkan anggota, atau anggota keluar sendiri. */
export function hapusAnggotaGrup(grupId: string, userId: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/members/${userId}`, z.null(), { token, method: "DELETE" });
}

// ---------- Rak ----------

/** GET /api/groups/:id/rak → semua item Rak (hanya anggota). */
export function daftarRakGrup(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/rak`, z.array(RakItem), { token, signal });
}

/** POST /api/groups/:id/rak → tambah materi berupa link. */
export function tambahLinkRakGrup(grupId: string, judul: string, url: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/rak`, RakItem, { token, method: "POST", body: { jenis: "link", judul, url } });
}

/**
 * Unggah file ke Rak dalam 3 langkah:
 * 1. minta signed upload URL ke server (server mengecek ukuran & tipe),
 * 2. unggah file langsung dari browser ke Supabase Storage (tidak lewat server Next.js),
 * 3. catat file ke Rak (server mengecek ulang dari metadata Storage).
 * @param mime Tipe file yang sudah lolos `MintaUploadBody` di form.
 * @returns Item Rak yang baru.
 */
export async function unggahFileRakGrup(grupId: string, judul: string, file: File, mime: RakMime, { token }: Opsi) {
  const { uploadUrl, storagePath } = await requestMeja(`/api/groups/${grupId}/rak/upload-url`, MintaUploadRespons, {
    token, method: "POST", body: { namaFile: file.name, mime, ukuran: file.size },
  });

  // Token upload ada di query `token` signed URL; supabase-js memakainya untuk menyusun request yang benar.
  const tokenUpload = new URL(uploadUrl).searchParams.get("token");
  if (!supabase || !tokenUpload) throw new MejaApiError("INTERNAL", "Pengunggahan belum dapat dimulai. Coba lagi.");
  const { error } = await supabase.storage.from(RAK_BUCKET).uploadToSignedUrl(storagePath, tokenUpload, file, { contentType: mime });
  if (error) throw new MejaApiError("INTERNAL", "Berkas gagal diunggah. Periksa jaringan lalu coba lagi.");

  return requestMeja(`/api/groups/${grupId}/rak/file`, RakItem, {
    token, method: "POST", body: { judul, storagePath, ukuran: file.size, mime },
  });
}

/** DELETE /api/rak/:id → hapus materi (pengunggah atau Owner). */
export function hapusRakGrup(itemId: string, { token }: Opsi) {
  return requestMeja(`/api/rak/${itemId}`, z.null(), { token, method: "DELETE" });
}

// ---------- Leaderboard ----------

export type LeaderboardGrup = z.infer<typeof Leaderboard>;

/** GET /api/groups/:id/leaderboard → peringkat waktu belajar di Meja Grup (minggu ini WIB atau sepanjang waktu). */
export function ambilLeaderboardGrup(grupId: string, range: LeaderboardGrup["range"], { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/leaderboard?range=${range}`, Leaderboard, { token, signal });
}

// ---------- Meja Grup ----------

export type MejaGrupData = z.infer<typeof MejaGrup>;

/** GET /api/groups/:id/meja → Meja akan datang + riwayat Meja Grup (hanya anggota). */
export function daftarMejaGrupApi(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/meja`, MejaGrup, { token, signal });
}

// ---------- Laporan & pembekuan (Owner) ----------

export type LaporanGrup = z.infer<typeof LaporanUntukOwner>;
export type PembekuanGrup = z.infer<typeof Pembekuan>;
const HalamanLaporan = page(LaporanUntukOwner);

/**
 * GET /api/groups/:id/reports → satu halaman laporan (hanya Owner), terbaru dulu.
 * Tidak lewat `requestMeja()` karena respons berhalaman `{ data, nextCursor }` ada di tingkat teratas,
 * sedangkan `requestMeja()` hanya mengembalikan isi `data`.
 */
export async function daftarLaporanGrupApi(
  grupId: string,
  status: z.infer<typeof StatusLaporan> | undefined,
  cursor: string | null,
  { token, signal }: Opsi,
): Promise<z.infer<typeof HalamanLaporan>> {
  const query = new URLSearchParams();
  if (status) query.set("status", status);
  if (cursor) query.set("cursor", cursor);
  let response: Response;
  try {
    response = await fetch(`/api/groups/${grupId}/reports?${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new MejaApiError("NETWORK", "Koneksi terputus. Periksa jaringan lalu coba lagi.");
  }
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const gagal = ApiError.safeParse(json);
    if (gagal.success) throw new MejaApiError(gagal.data.error.code, gagal.data.error.message, gagal.data.error.fields);
    throw new MejaApiError("INTERNAL", "Permintaan belum berhasil. Coba lagi.");
  }
  const hasil = HalamanLaporan.safeParse(json);
  if (!hasil.success) throw new MejaApiError("INTERNAL", "Respons server tidak valid. Coba lagi.");
  return hasil.data;
}

/** POST /api/groups/:id/reports/:reportId/action → Pembekuan untuk aksi `bekukan`, null untuk aksi lain. */
export function tindakLaporanGrup(grupId: string, laporanId: string, aksi: z.infer<typeof TindakLaporanBody>["aksi"], { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/reports/${laporanId}/action`, Pembekuan.nullable(), {
    token,
    method: "POST",
    body: { aksi },
  });
}

/** GET /api/groups/:id/pembekuan → pembekuan yang masih berlaku (hanya Owner). */
export function daftarPembekuanGrup(grupId: string, { token, signal }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/pembekuan`, z.array(Pembekuan), { token, signal });
}

/** DELETE /api/groups/:id/pembekuan/:userId → cabut pembekuan lebih awal. */
export function batalkanPembekuanGrup(grupId: string, userId: string, { token }: Opsi) {
  return requestMeja(`/api/groups/${grupId}/pembekuan/${userId}`, z.null(), { token, method: "DELETE" });
}

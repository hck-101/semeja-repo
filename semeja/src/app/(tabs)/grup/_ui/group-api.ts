// Helper klien untuk API Grup P0 (Dev 2): satu fungsi per endpoint /api/groups/*, dipakai komponen di folder ini.
import { z } from "zod";
import { ApiError } from "@/contracts/common";
import { Anggota, GrupDetail, GrupRingkas, Permintaan, type BuatGrupBody, type UbahGrupBody } from "@/contracts/grup";
import { supabase } from "@/lib/supabase";
import { dataGrup, type GrupPreviewData } from "./group-data";

/** Hasil pemanggilan API: data, atau pesan error yang siap ditampilkan. Sama dengan pola usePlacePicker. */
export type Hasil<T> = { ok: true; data: T } | { ok: false; message: string };

const PESAN_BELUM_MASUK = "Masuk dulu untuk melihat Grup.";

type Sesi = { token: string; userId: string };

/**
 * Ambil token dan id pengguna dari sesi Supabase Auth di browser.
 * Id profil = id pengguna Supabase (`profiles.id = auth.users.id`, ERD).
 * @returns sesi, atau null jika belum login.
 */
async function ambilSesi(): Promise<Sesi | null> {
  const { data } = await supabase.auth.getSession();
  const sesi = data.session;
  return sesi ? { token: sesi.access_token, userId: sesi.user.id } : null;
}

/** Ambil isi `data` dari respons sukses `{ data: ... }`. */
function dataDari(payload: unknown): unknown {
  return typeof payload === "object" && payload !== null && "data" in payload ? payload.data : undefined;
}

/** Baca pesan dari respons error API; pesan server ditampilkan apa adanya. */
async function pesanError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = ApiError.safeParse(payload);
  return parsed.success ? parsed.data.error.message : "Terjadi kesalahan. Coba lagi.";
}

/**
 * Panggil satu endpoint API dengan token login, lalu validasi isi `data` dengan skema kontrak.
 * Validasi di klien menjaga UI dari bentuk data yang tidak sesuai kontrak.
 * @param path URL API.
 * @param skema skema kontrak untuk `data`.
 * @param opsi method dan body JSON (opsional).
 */
async function panggil<T>(
  path: string,
  skema: z.ZodType<T>,
  opsi: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown } = {},
): Promise<Hasil<T>> {
  const sesi = await ambilSesi();
  if (!sesi) return { ok: false, message: PESAN_BELUM_MASUK };

  let response: Response;
  try {
    response = await fetch(path, {
      method: opsi.method ?? "GET",
      headers: {
        authorization: `Bearer ${sesi.token}`,
        ...(opsi.body !== undefined && { "content-type": "application/json" }),
      },
      body: opsi.body !== undefined ? JSON.stringify(opsi.body) : undefined,
      // Data Grup bisa berubah karena aksi orang lain (Owner, anggota), jadi jangan pakai cache.
      cache: "no-store",
    });
  } catch {
    return { ok: false, message: "Tidak bisa terhubung ke server. Coba lagi." };
  }
  if (!response.ok) return { ok: false, message: await pesanError(response) };

  const parsed = skema.safeParse(dataDari(await response.json().catch(() => null)));
  if (!parsed.success) return { ok: false, message: "Data dari server tidak dapat dibaca." };
  return { ok: true, data: parsed.data };
}

const urlGrup = (grupId: string) => `/api/groups/${encodeURIComponent(grupId)}`;

// ---------- Grup ----------

/** `GET /api/groups?mine=1`: Grup yang saya ikuti. */
export function daftarGrupSaya(): Promise<Hasil<GrupRingkas[]>> {
  return panggil("/api/groups?mine=1", GrupRingkas.array());
}

/** `GET /api/groups/:id`: detail Grup + status keanggotaan saya. */
export function ambilGrup(grupId: string): Promise<Hasil<GrupDetail>> {
  return panggil(urlGrup(grupId), GrupDetail);
}

/** `POST /api/groups`: buat Grup; saya jadi Owner. */
export function buatGrup(body: z.infer<typeof BuatGrupBody>): Promise<Hasil<GrupDetail>> {
  return panggil("/api/groups", GrupDetail, { method: "POST", body });
}

/** `PATCH /api/groups/:id`: ubah info Grup (hanya Owner). */
export function ubahGrup(grupId: string, body: z.infer<typeof UbahGrupBody>): Promise<Hasil<GrupDetail>> {
  return panggil(urlGrup(grupId), GrupDetail, { method: "PATCH", body });
}

/** `POST /api/groups/:id/join`: gabung Grup publik. */
export function gabungGrup(grupId: string): Promise<Hasil<GrupDetail>> {
  return panggil(`${urlGrup(grupId)}/join`, GrupDetail, { method: "POST" });
}

/** `POST /api/groups/join-by-code`: gabung lewat kode undangan. */
export function gabungDenganKode(code: string): Promise<Hasil<GrupDetail>> {
  return panggil("/api/groups/join-by-code", GrupDetail, { method: "POST", body: { code } });
}

// ---------- Permintaan gabung ----------

/** `POST /api/groups/:id/requests`: kirim permintaan gabung Grup privat. */
export function kirimPermintaan(grupId: string, pesan: string): Promise<Hasil<z.infer<typeof Permintaan>>> {
  return panggil(`${urlGrup(grupId)}/requests`, Permintaan, { method: "POST", body: { pesan } });
}

/** `GET /api/groups/:id/requests?status=pending`: permintaan yang menunggu (hanya Owner). */
export function daftarPermintaan(grupId: string): Promise<Hasil<z.infer<typeof Permintaan>[]>> {
  return panggil(`${urlGrup(grupId)}/requests?status=pending`, Permintaan.array());
}

/** `PATCH /api/groups/:id/requests/:reqId`: Owner menerima atau menolak permintaan. */
export function putuskanPermintaan(
  grupId: string,
  permintaanId: string,
  status: "diterima" | "ditolak",
): Promise<Hasil<z.infer<typeof Permintaan>>> {
  return panggil(`${urlGrup(grupId)}/requests/${encodeURIComponent(permintaanId)}`, Permintaan, {
    method: "PATCH",
    body: { status },
  });
}

// ---------- Anggota ----------

/** `GET /api/groups/:id/members`: daftar anggota. */
export function daftarAnggota(grupId: string): Promise<Hasil<z.infer<typeof Anggota>[]>> {
  return panggil(`${urlGrup(grupId)}/members`, Anggota.array());
}

/** `POST /api/groups/:id/members`: Owner menambah anggota lewat username. */
export function tambahAnggota(grupId: string, username: string): Promise<Hasil<z.infer<typeof Anggota>>> {
  return panggil(`${urlGrup(grupId)}/members`, Anggota, { method: "POST", body: { username } });
}

/** `PATCH /api/groups/:id/members/:userId`: Owner mengatur izin buka Meja. */
export function ubahIzinBukaMeja(
  grupId: string,
  userId: string,
  bolehBukaMeja: boolean,
): Promise<Hasil<z.infer<typeof Anggota>>> {
  return panggil(`${urlGrup(grupId)}/members/${encodeURIComponent(userId)}`, Anggota, {
    method: "PATCH",
    body: { bolehBukaMeja },
  });
}

/** `DELETE /api/groups/:id/members/:userId`: Owner mengeluarkan anggota. */
export function keluarkanAnggota(grupId: string, userId: string): Promise<Hasil<null>> {
  return panggil(`${urlGrup(grupId)}/members/${encodeURIComponent(userId)}`, z.null(), { method: "DELETE" });
}

/** `DELETE /api/groups/:id/members/:userId` dengan id sendiri: anggota keluar dari Grup. */
export async function keluarDariGrup(grupId: string): Promise<Hasil<null>> {
  const sesi = await ambilSesi();
  if (!sesi) return { ok: false, message: PESAN_BELUM_MASUK };
  return keluarkanAnggota(grupId, sesi.userId);
}

// ---------- Gabungan untuk layar ----------

/**
 * Muat semua data satu Grup untuk layar: detail, lalu anggota (jika saya anggota) dan
 * permintaan pending (jika saya Owner). Dua yang terakhir dipanggil paralel.
 * Hanya memanggil endpoint yang diizinkan untuk peran saya supaya tidak memicu 403.
 */
export async function muatDataGrup(grupId: string): Promise<Hasil<GrupPreviewData>> {
  const detail = await ambilGrup(grupId);
  if (!detail.ok) return detail;
  const { saya } = detail.data;

  const kosong = <T,>(): Promise<Hasil<T[]>> => Promise.resolve({ ok: true, data: [] });
  const [anggota, permintaan] = await Promise.all([
    saya.isAnggota ? daftarAnggota(grupId) : kosong<z.infer<typeof Anggota>>(),
    saya.peran === "owner" ? daftarPermintaan(grupId) : kosong<z.infer<typeof Permintaan>>(),
  ]);
  if (!anggota.ok) return anggota;
  if (!permintaan.ok) return permintaan;
  return { ok: true, data: dataGrup(detail.data, anggota.data, permintaan.data) };
}

/**
 * Muat semua Grup yang saya ikuti, lengkap untuk daftar Grup.
 * Daftar Grup menampilkan Owner, peran saya, dan jumlah permintaan pending, yang tidak ada
 * di `GrupRingkas`, jadi detail tiap Grup diambil juga.
 */
export async function muatGrupSaya(): Promise<Hasil<GrupPreviewData[]>> {
  const daftar = await daftarGrupSaya();
  if (!daftar.ok) return daftar;

  const semua = await Promise.all(daftar.data.map((grup) => muatDataGrup(grup.id)));
  const data: GrupPreviewData[] = [];
  for (const hasil of semua) {
    if (!hasil.ok) return hasil;
    data.push(hasil.data);
  }
  return { ok: true, data };
}

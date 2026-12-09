import "server-only";
import { randomUUID } from "node:crypto";
import { PATOKAN_MAKS_BYTE, PATOKAN_TIPE, type PatokanUploadBody, type PatokanUploadRespons } from "@/contracts/meja";
import { HttpError } from "./api";
import { supabaseAdmin } from "./supabase-admin";

const BUCKET = "patokan-meja";
const BERLAKU_DETIK = 60 * 60;
const EKSTENSI: Record<(typeof PATOKAN_TIPE)[number], string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const storage = () => supabaseAdmin.storage.from(BUCKET);

// Path = <grupId>/<userId>/<uuid>.<ext>; ukuran dan tipe asli juga dibatasi bucket (migrasi), jadi klien tidak bisa berbohong
export async function buatUrlUploadPatokan(grupId: string, userId: string, body: PatokanUploadBody): Promise<PatokanUploadRespons> {
  const ekstensi = EKSTENSI[body.mime as keyof typeof EKSTENSI];
  if (!ekstensi) throw new HttpError("FILE_TYPE_NOT_ALLOWED", "Foto patokan harus JPG, PNG, atau WebP");
  if (body.ukuran > PATOKAN_MAKS_BYTE) throw new HttpError("FILE_TOO_LARGE", "Foto patokan maksimal 2 MB");
  const path = `${grupId}/${userId}/${randomUUID()}.${ekstensi}`;
  const { data, error } = await storage().createSignedUploadUrl(path);
  if (error) {
    console.error("Tautan unggah bertanda tangan foto patokan gagal", error);
    throw new HttpError("INTERNAL", "Pengunggahan foto belum dapat disiapkan, coba lagi");
  }
  return { path, token: data.token };
}

// Hanya foto yang diunggah pengguna ini untuk Grup ini yang boleh dipasang di Meja
export function cekPathPatokan(path: string | null | undefined, grupId: string, userId: string): void {
  if (!path) return;
  const pola = new RegExp(`^${grupId}/${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`);
  if (!pola.test(path)) {
    throw new HttpError("VALIDATION_FAILED", "Foto patokan tidak valid, unggah ulang", { patokanFotoPath: "Foto patokan tidak valid, unggah ulang" });
  }
}

// Signed URL 1 jam; jika gagal (misal file belum terunggah) Meja tetap tampil tanpa foto
export async function urlFotoPatokan(path: string | null): Promise<string | null> {
  if (!path) return null;
  try {
    const { data, error } = await storage().createSignedUrl(path, BERLAKU_DETIK);
    if (error) throw error;
    return data.signedUrl;
  } catch (e) {
    console.error(`Signed URL foto patokan ${path} gagal`, e);
    return null;
  }
}

// Foto lama yang diganti/dihapus dibuang dari Storage; gagal hapus tidak membatalkan perubahan Meja
export async function hapusFotoPatokan(path: string): Promise<void> {
  try {
    const { error } = await storage().remove([path]);
    if (error) throw error;
  } catch (e) {
    console.error(`Hapus foto patokan ${path} gagal`, e);
  }
}

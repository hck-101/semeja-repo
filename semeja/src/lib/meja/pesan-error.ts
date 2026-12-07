// Kode error API -> kalimat untuk pengguna (server mengirim kode, UI yang menerjemahkan)
import type { ErrorCode } from "@/contracts";
import { ErrorApi } from "@/lib/klien-api";

const PESAN: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: "Sesi login habis. Silakan masuk lagi.",
  PROFILE_INCOMPLETE: "Lengkapi profil dulu sebelum membuka Meja.",
  NOT_FOUND: "Data tidak ditemukan.",
  NOT_GROUP_MEMBER: "Kamu bukan anggota Grup ini.",
  CANNOT_OPEN_MEJA: "Kamu belum punya izin membuka Meja di Grup ini. Minta izin ke Owner.",
  FROZEN_IN_GROUP: "Kamu sedang dibekukan di Grup ini.",
  MEJA_CLOSED: "Meja ini sudah selesai atau dibatalkan.",
  ALREADY_CHECKED_IN: "Kamu sudah check-in, jadi tidak bisa batal gabung.",
  BLOCKED: "Meja tidak ditemukan.",
  PLACE_NOT_PUBLIC: "Grup publik hanya bisa memakai tempat umum",
  PLACE_NOT_FOUND: "Tempat tidak ditemukan. Pilih ulang lokasi.",
  INVALID_TIME_RANGE: "Total rundown maksimal 12 jam",
  VALIDATION_FAILED: "Ada isian yang belum benar.",
  RATE_LIMITED: "Terlalu sering. Coba lagi sebentar lagi.",
};

export function pesanError(e: unknown): string {
  if (e instanceof ErrorApi) return PESAN[e.code] ?? "Terjadi kesalahan. Coba lagi.";
  return "Tidak bisa terhubung ke server. Cek koneksi lalu coba lagi.";
}

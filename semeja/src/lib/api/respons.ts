// Format respons API: sukses { data }, gagal { error: { code, message, fields? } } sesuai docs/api.md
import { z } from "zod";
import { ERROR_STATUS, type ErrorCode } from "@/contracts";

// Pesan default per kode error (bahasa Indonesia, boleh ditampilkan langsung di UI)
export const PESAN_ERROR: Record<ErrorCode, string> = {
  VALIDATION_FAILED: "Data yang dikirim belum benar",
  UNAUTHENTICATED: "Kamu perlu masuk dulu",
  FORBIDDEN: "Kamu tidak punya akses",
  NOT_FOUND: "Data tidak ditemukan",
  RATE_LIMITED: "Terlalu sering, coba lagi sebentar",
  INTERNAL: "Terjadi kesalahan di server",
  UNDER_AGE: "Semeja hanya untuk pengguna 18 tahun ke atas",
  USERNAME_TAKEN: "Username sudah dipakai",
  ACCOUNT_FROZEN: "Akunmu sedang dibekukan",
  PROFILE_INCOMPLETE: "Lengkapi profil dulu",
  SESSION_ALREADY_ACTIVE: "Masih ada sesi solo yang berjalan",
  SESSION_NOT_ACTIVE: "Tidak ada sesi solo yang berjalan",
  NOT_GROUP_MEMBER: "Kamu bukan anggota Grup ini",
  NOT_GROUP_OWNER: "Hanya Owner Grup yang bisa melakukan ini",
  ALREADY_MEMBER: "Kamu sudah menjadi anggota",
  GROUP_IS_PRIVATE: "Grup ini privat, kirim permintaan gabung",
  REQUEST_ALREADY_PENDING: "Permintaanmu masih menunggu persetujuan",
  INVALID_INVITE_CODE: "Kode undangan tidak valid",
  CANNOT_OPEN_MEJA: "Kamu belum punya izin membuka Meja di Grup ini",
  FILE_TOO_LARGE: "Ukuran file maksimal 10 MB",
  FILE_TYPE_NOT_ALLOWED: "Tipe file tidak didukung",
  PLACE_NOT_PUBLIC: "Grup publik hanya bisa memakai tempat umum",
  PLACE_NOT_FOUND: "Tempat tidak ditemukan",
  INVALID_TIME_RANGE: "Total durasi segmen maksimal 12 jam",
  NOT_MEJA_HOST: "Hanya Host atau co-host yang bisa melakukan ini",
  MEJA_NOT_EDITABLE: "Meja yang sudah dimulai tidak bisa diubah",
  MEJA_CLOSED: "Meja sudah selesai atau dibatalkan",
  MEJA_NOT_TODAY: "Check-in hanya bisa di hari Meja berlangsung",
  INVALID_CLOCK_TRANSITION: "Aksi ini tidak bisa dilakukan sekarang",
  INVALID_QR_TOKEN: "QR tidak valid atau sudah kedaluwarsa, scan ulang",
  ALREADY_CHECKED_IN: "Kamu sudah check-in",
  NOT_CHECKED_IN: "Kamu belum check-in",
  BLOCKED: "Data tidak ditemukan",
  NOT_ADMIN: "Hanya admin yang bisa melakukan ini",
  AI_UNAVAILABLE: "Fitur AI sedang tidak tersedia",
};

// Dilempar di mana saja dalam route handler, lalu diubah jadi respons oleh tanganiApi()
export class GagalApi extends Error {
  constructor(
    public code: ErrorCode,
    message?: string,
    public fields?: Record<string, string>,
  ) {
    super(message ?? PESAN_ERROR[code]);
  }
}

// Respons sukses: { data }
export function ok<T>(data: T, status = 200): Response {
  return Response.json({ data }, { status });
}

// Respons gagal: { error }, status HTTP diambil dari ERROR_STATUS di kontrak
export function gagal(code: ErrorCode, message = PESAN_ERROR[code], fields?: Record<string, string>): Response {
  return Response.json({ error: { code, message, ...(fields && { fields }) } }, { status: ERROR_STATUS[code] });
}

// Ubah error zod jadi { "segmen.0.durasiRencanaMenit": "pesan" }
function fieldsDariZod(err: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of err.issues) {
    const kunci = issue.path.map(String).join(".") || "_";
    fields[kunci] ??= issue.message;
  }
  return fields;
}

// Pembungkus route handler: menangkap GagalApi, ZodError, dan error tak terduga
export function tanganiApi<C>(handler: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof GagalApi) return gagal(err.code, err.message, err.fields);
      if (err instanceof z.ZodError) return gagal("VALIDATION_FAILED", undefined, fieldsDariZod(err));
      console.error(err);
      return gagal("INTERNAL");
    }
  };
}

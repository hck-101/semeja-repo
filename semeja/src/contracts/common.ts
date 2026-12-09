/**
 * Kontrak bersama Semeja: tipe dasar, format respons, dan kode error.
 * Frontend dan backend WAJIB meng-import dari folder ini, jangan menulis ulang tipe sendiri.
 * Perubahan kontrak = Pull Request yang direview minimal 1 dev lain yang memakainya.
 */
import { z } from "zod";

// ---------- Tipe dasar ----------

export const Id = z.string().uuid();
export type Id = z.infer<typeof Id>;

/** Waktu selalu ISO 8601 UTC di API, misal "2026-12-13T06:00:00.000Z". Tampilkan dalam WIB di klien. */
export const Timestamp = z.string().datetime();
export type Timestamp = z.infer<typeof Timestamp>;

/** Tanggal tanpa jam, misal "2004-05-17". */
export const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const LatLng = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LatLng = z.infer<typeof LatLng>;

// ---------- Format respons ----------

/** Respons sukses: { data: T } */
export const ok = <T extends z.ZodTypeAny>(data: T) => z.object({ data });

/** Respons daftar berhalaman: { data: T[], nextCursor: string | null } */
export const page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), nextCursor: z.string().nullable() });

export const CursorQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// ---------- Error ----------

/**
 * Kode error. Tambah kode baru di sini (jangan pakai string bebas di route handler).
 * Status HTTP yang dipakai ada di ERROR_STATUS.
 */
export const ErrorCode = z.enum([
  // umum
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "RATE_LIMITED",
  "INTERNAL",
  // akun
  "UNDER_AGE",
  "USERNAME_TAKEN",
  "PROFILE_INCOMPLETE",
  // sesi solo
  "SESSION_ALREADY_ACTIVE",
  "SESSION_NOT_ACTIVE",
  // grup
  "NOT_GROUP_MEMBER",
  "NOT_GROUP_OWNER",
  "ALREADY_MEMBER",
  "GROUP_IS_PRIVATE",
  "REQUEST_ALREADY_PENDING",
  "INVALID_INVITE_CODE",
  "CANNOT_OPEN_MEJA",
  // rak
  "FILE_TOO_LARGE",
  "FILE_TYPE_NOT_ALLOWED",
  // tempat & meja
  "PLACE_NOT_PUBLIC",
  "PLACE_NOT_FOUND",
  "INVALID_TIME_RANGE",
  "NOT_MEJA_HOST",
  "MEJA_NOT_EDITABLE",
  "MEJA_CLOSED",
  "MEJA_NOT_TODAY",
  "INVALID_CLOCK_TRANSITION",
  "INVALID_QR_TOKEN",
  "ALREADY_CHECKED_IN",
  "NOT_CHECKED_IN",
  "BLOCKED",
  "FROZEN_IN_GROUP",
  // challenge
  "SEGMENT_TYPE_MISMATCH",
  "CONTENT_LOCKED",
  "CONTENT_NOT_OPEN",
  "QUIZ_NOT_OPEN",
  "QUIZ_CLOSED",
  "QUIZ_ALREADY_ANSWERED",
  "SEGMENT_NOT_RUNNING",
  // laporan
  "CANNOT_REPORT_OWNER",
  // AI
  "AI_UNAVAILABLE",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  INTERNAL: 500,
  UNDER_AGE: 422,
  USERNAME_TAKEN: 409,
  PROFILE_INCOMPLETE: 403,
  SESSION_ALREADY_ACTIVE: 409,
  SESSION_NOT_ACTIVE: 409,
  NOT_GROUP_MEMBER: 403,
  NOT_GROUP_OWNER: 403,
  ALREADY_MEMBER: 409,
  GROUP_IS_PRIVATE: 403,
  REQUEST_ALREADY_PENDING: 409,
  INVALID_INVITE_CODE: 404,
  CANNOT_OPEN_MEJA: 403,
  FILE_TOO_LARGE: 422,
  FILE_TYPE_NOT_ALLOWED: 422,
  PLACE_NOT_PUBLIC: 422,
  PLACE_NOT_FOUND: 404,
  INVALID_TIME_RANGE: 422,
  NOT_MEJA_HOST: 403,
  MEJA_NOT_EDITABLE: 409,
  MEJA_CLOSED: 409,
  MEJA_NOT_TODAY: 409,
  INVALID_CLOCK_TRANSITION: 409,
  INVALID_QR_TOKEN: 422,
  ALREADY_CHECKED_IN: 409,
  NOT_CHECKED_IN: 409,
  BLOCKED: 404, // sengaja 404 supaya keberadaan pemblokir tidak bocor
  FROZEN_IN_GROUP: 403,
  SEGMENT_TYPE_MISMATCH: 422,
  CONTENT_LOCKED: 409,
  CONTENT_NOT_OPEN: 403,
  QUIZ_NOT_OPEN: 403,
  QUIZ_CLOSED: 409,
  QUIZ_ALREADY_ANSWERED: 409,
  SEGMENT_NOT_RUNNING: 409,
  CANNOT_REPORT_OWNER: 422,
  AI_UNAVAILABLE: 503,
};

export const ApiError = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    /** Detail validasi per field, hanya untuk VALIDATION_FAILED. */
    fields: z.record(z.string(), z.string()).optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;

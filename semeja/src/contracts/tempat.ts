/** Kontrak Dev 4: tempat (Geoapify, ADR-0011). DIPAKAI DEV 3 di form Buka Meja. */
import { z } from "zod";
import { Id, LatLng } from "./common";

/**
 * Daftar putih kategori Geoapify yang dihitung "tempat umum".
 * Hanya tempat dengan salah satu kategori ini yang boleh dipakai Meja di Grup publik.
 */
export const TIPE_TEMPAT_UMUM = [
  "catering.cafe",
  "catering.restaurant",
  "education.library",
  "education.university",
  "education.college",
  "commercial.books",
  "commercial.shopping_mall",
  "office.coworking",
] as const;

/** GET /api/places/autocomplete?q=kcf&sessionToken=...&lat=&lng= */
export const AutocompleteQuery = z.object({
  q: z.string().min(2).max(100),
  sessionToken: z.string().optional(), // hanya untuk kompatibilitas; tidak memengaruhi kredit Geoapify
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
});

export const SaranTempat = z.object({
  placeId: z.string(), // place_id Geoapify
  judul: z.string(), // "KCF Kemang"
  subjudul: z.string(), // "Jl. Kemang Raya No. 1, Jakarta Selatan"
});

/** POST /api/places/resolve */
export const ResolvePlaceBody = z.object({
  placeId: z.string(),
  sessionToken: z.string().optional(),
});

/** Objek tempat lengkap. Hanya dikirim ke pengguna yang boleh melihat alamat persis. */
export const Tempat = z.object({
  id: Id,
  placeId: z.string(), // disimpan di kolom tempat.external_place_id
  nama: z.string(),
  alamat: z.string(),
  lokasi: LatLng,
  tipeUtama: z.string().nullable(),
  isPublik: z.boolean(), // true jika tipeUtama ada di TIPE_TEMPAT_UMUM
  kecamatan: z.string(),
});
export type Tempat = z.infer<typeof Tempat>;

/** Bentuk lokasi untuk non-anggota Grup privat: tanpa nama tempat, alamat, atau titik asli. */
export const AreaPrivat = z.object({
  kecamatan: z.string(), // "Kebayoran Baru"
  label: z.string(), // "Area Blok M"
  pusat: LatLng, // titik tengah kecamatan, BUKAN lokasi asli
});
export type AreaPrivat = z.infer<typeof AreaPrivat>;

/**
 * Lokasi Meja seperti yang diterima klien. Server memilih bentuknya (ADR-0005):
 * - "persis": Grup publik, atau pengguna adalah anggota Grup privat
 * - "area": non-anggota Grup privat
 */
export const LokasiMeja = z.discriminatedUnion("tingkat", [
  z.object({ tingkat: z.literal("persis"), tempat: Tempat }),
  z.object({ tingkat: z.literal("area"), area: AreaPrivat }),
]);
export type LokasiMeja = z.infer<typeof LokasiMeja>;

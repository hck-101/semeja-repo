/** Kontrak Dev 4: tempat Geoapify. DIPAKAI DEV 3 di form Buka Meja. */
import { z } from "zod";
import { Id, LatLng } from "./common";

/**
 * Daftar putih kategori Geoapify yang dihitung "tempat umum".
 * Hanya tempat dengan salah satu tipe ini yang boleh dipakai Meja di Grup publik.
 * Cocokkan dengan kategori Geoapify sebelum mengubah daftar ini.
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

/** GET /api/places/autocomplete?q=kcf&umum=1 (sessionToken opsional, tidak dipakai provider). */
export const AutocompleteQuery = z
  .object({
    q: z.string().min(2).max(100),
    umum: z.literal("1").optional().transform(nilai => nilai === "1"),
    sessionToken: z.string().uuid().optional(),
    lat: z.coerce.number().optional(),
    lng: z.coerce.number().optional(),
  })
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), {
    message: "lat dan lng harus dikirim bersama",
    path: ["lat"],
  })
  .refine(
    (query) => {
      if (query.lat === undefined || query.lng === undefined) return true;
      return (
        query.lat >= -90 &&
        query.lat <= 90 &&
        query.lng >= -180 &&
        query.lng <= 180
      );
    },
    {
      message: "koordinat berada di luar rentang yang valid",
      path: ["lat"],
    },
  );

export const SaranTempat = z.object({
  placeId: z.string(),
  judul: z.string(), // "KCF Kemang"
  subjudul: z.string(), // "Jl. Kemang Raya No. 1, Jakarta Selatan"
});
export type SaranTempat = z.infer<typeof SaranTempat>;

/** POST /api/places/resolve */
export const ResolvePlaceBody = z.object({
  placeId: z.string().min(1),
  sessionToken: z.string().uuid().optional(),
});

/** Objek tempat lengkap. Hanya dikirim ke pengguna yang boleh melihat alamat persis. */
export const Tempat = z.object({
  id: Id,
  placeId: z.string(),
  nama: z.string(),
  alamat: z.string(),
  lokasi: LatLng,
  tipeUtama: z.string().nullable(),
  isPublik: z.boolean(), // true jika tipeUtama ada di TIPE_TEMPAT_UMUM atau subkategorinya (misal "catering.cafe.coffee_shop")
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

export function kunciAreaPeta({ kecamatan, pusat }: Pick<AreaPrivat, "kecamatan" | "pusat">) {
  return JSON.stringify([kecamatan.toLowerCase(), pusat.lat, pusat.lng]);
}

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

/**
 * Respons GET /api/places/autocomplete. sumber "cache" = kuota Geoapify hari ini hampir habis (atau Geoapify
 * menolak karena batas), jadi saran hanya dicari dari tempat yang sudah tersimpan. Memilihnya tidak memakan kredit.
 */
export const AutocompleteRespons = z.object({
  saran: z.array(SaranTempat),
  sumber: z.enum(["geoapify", "cache"]),
});
export type AutocompleteRespons = z.infer<typeof AutocompleteRespons>;

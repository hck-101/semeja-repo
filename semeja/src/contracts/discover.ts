/** Kontrak Dev 4: peta dan daftar Meja. */
import { z } from "zod";
import { Id, LatLng } from "./common";
import { GrupRingkas } from "./grup";
import { MejaRingkas } from "./meja";
import { AreaPrivat } from "./tempat";
import { RentangWaktu } from "./enums";

/** Batas jumlah minat dalam satu permintaan, supaya query filter tidak tumbuh tanpa batas. */
export const MAKS_MINAT_FILTER = 20;
export const MAKS_PANJANG_MINAT_TEKS = 120;

/** "id1,id2" → ["id1","id2"], tanpa duplikat */
const DaftarId = z
  .string()
  .max(900)
  .optional()
  .transform((nilai) => nilai?.split(",").map((id) => id.trim()).filter(Boolean) ?? [])
  .pipe(z.array(Id).max(MAKS_MINAT_FILTER))
  .transform((ids) => [...new Set(ids)]);

const Lintang = z.coerce.number().finite().min(-90).max(90);
const Bujur = z.coerce.number().finite().min(-180).max(180);
export const MAKS_PANJANG_DAERAH = 80;
const Daerah = z.string().trim().min(1).max(MAKS_PANJANG_DAERAH)
  .refine((nilai) => !nilai.includes("\0"), "Nama daerah tidak valid")
  .optional();
const MinatTeks = z.string().trim().min(1).max(MAKS_PANJANG_MINAT_TEKS)
  .refine((nilai) => !nilai.includes("\0"), "Kata kunci minat tidak valid")
  .optional();

const FilterPeta = z.object({
  area: Daerah,
  waktu: RentangWaktu.default("hari_ini"),
  minat: DaftarId,
  minatTeks: MinatTeks,
});

/** GET /api/discover/map — gunakan batas layar atau cari dengan nama daerah atau kata kunci. */
export const PetaQuery = z.union([
  FilterPeta.extend({
    swLat: Lintang,
    swLng: Bujur,
    neLat: Lintang,
    neLng: Bujur,
  })
    .refine((q) => q.swLat < q.neLat, { message: "Batas selatan harus di bawah batas utara", path: ["neLat"] })
    .refine((q) => q.swLng < q.neLng, { message: "Batas barat harus di sebelah kiri batas timur", path: ["neLng"] }),
  FilterPeta.extend({ swLat: z.never().optional(), swLng: z.never().optional(), neLat: z.never().optional(), neLng: z.never().optional() })
    .refine((q) => q.area !== undefined || q.minatTeks !== undefined, {
      message: "Isi daerah atau kata kunci untuk mencari tanpa batas layar",
      path: ["area"],
    }),
]);
export type PetaQuery = z.infer<typeof PetaQuery>;

/** Satu titik = satu tempat umum, berisi semua Meja publik (atau Meja privat yang saya ikuti) di sana. */
export const TitikPeta = z.object({
  tempatId: Id,
  nama: z.string(),
  lokasi: LatLng,
  meja: z.array(MejaRingkas),
});
export type TitikPeta = z.infer<typeof TitikPeta>;

/** Satu lingkaran = satu kecamatan, gabungan Meja privat yang tidak boleh saya lihat lokasinya. */
export const AreaPeta = AreaPrivat.extend({
  jumlahMeja: z.number().int(),
  meja: z.array(MejaRingkas), // lokasi tiap Meja bertingkat "area"
});
export type AreaPeta = z.infer<typeof AreaPeta>;

export const PetaRespons = z.object({
  titik: z.array(TitikPeta),
  area: z.array(AreaPeta),
});
export type PetaRespons = z.infer<typeof PetaRespons>;

/**
 * GET /api/discover/list — isi area, kata kunci minat/topik, atau lat+lng ("Sekitar saya").
 * `area` = nama kecamatan, kota/kabupaten, atau provinsi. Dengan lat+lng daftar diurutkan dari yang
 * terdekat; hanya area → `jarakMeter` null dan urutan mengikuti waktu mulai.
 */
export const DaftarQuery = z
  .object({
    area: Daerah,
    lat: Lintang.optional(),
    lng: Bujur.optional(),
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
    minatTeks: MinatTeks,
    cursor: z.string().max(200).optional(),
  })
  .refine((q) => q.area !== undefined || q.minatTeks !== undefined || (q.lat !== undefined && q.lng !== undefined), {
    message: "Isi daerah atau kata kunci, atau aktifkan lokasi",
    path: ["area"],
  });
export type DaftarQuery = z.infer<typeof DaftarQuery>;

export const MejaDiDaftar = MejaRingkas.extend({
  jarakMeter: z.number().int().nullable(),
  jarakPerkiraan: z.boolean(), // true untuk Meja privat: dihitung dari pusat kecamatan
});
export type MejaDiDaftar = z.infer<typeof MejaDiDaftar>;

export const KelompokGrup = z.object({
  grup: GrupRingkas,
  meja: z.array(MejaDiDaftar),
});
export type KelompokGrup = z.infer<typeof KelompokGrup>;

export const DaftarRespons = z.object({
  data: z.array(KelompokGrup),
  nextCursor: z.string().nullable(),
});
export type DaftarRespons = z.infer<typeof DaftarRespons>;

/** Jumlah Meja di bagian "Sesuai minatmu"; bagian ini ringkasan, bukan daftar lengkap. */
export const MAKS_REKOMENDASI = 5;

/**
 * GET /api/discover/recommendations — Meja yang cocok dengan minat di profil saya (P2).
 * Area/lokasi/waktu sama dengan DaftarQuery; minat diambil server dari profil, bukan dari query.
 * Ditulis ulang, bukan DaftarQuery.omit(): Zod 4 menolak omit pada objek yang punya refine.
 */
export const RekomendasiQuery = z
  .object({
    area: Daerah,
    lat: Lintang.optional(),
    lng: Bujur.optional(),
    waktu: RentangWaktu.default("hari_ini"),
  })
  .refine((q) => q.area !== undefined || (q.lat !== undefined && q.lng !== undefined), {
    message: "Isi daerah atau aktifkan lokasi",
    path: ["area"],
  });
export type RekomendasiQuery = z.infer<typeof RekomendasiQuery>;

export const RekomendasiRespons = z.object({
  /** Urut dari yang terdekat (atau waktu mulai jika tanpa lokasi); Meja yang sudah saya ikuti tidak ikut. */
  meja: z.array(MejaDiDaftar).max(MAKS_REKOMENDASI),
  /** false jika profil belum punya minat: klien mengajak memilih minat, bukan bilang "tidak ada Meja". */
  adaMinat: z.boolean(),
});
export type RekomendasiRespons = z.infer<typeof RekomendasiRespons>;

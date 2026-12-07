/** Kontrak Dev 4: peta dan daftar Meja. */
import { z } from "zod";
import { Id, LatLng } from "./common";
import { GrupRingkas } from "./grup";
import { MejaRingkas } from "./meja";
import { AreaPrivat } from "./tempat";
import { RentangWaktu } from "./enums";

/** "id1,id2" → ["id1","id2"] */
const DaftarId = z
  .string()
  .max(800)
  .optional()
  .transform((value) => value?.split(",").map((id) => id.trim()).filter(Boolean) ?? [])
  .pipe(z.array(Id).max(20))
  .transform((ids) => [...new Set(ids)]);

const Lintang = z.coerce.number().finite().min(-90).max(90);
const Bujur = z.coerce.number().finite().min(-180).max(180);

/** GET /api/discover/map */
export const PetaQuery = z
  .object({
    swLat: Lintang,
    swLng: Bujur,
    neLat: Lintang,
    neLng: Bujur,
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
  })
  .refine((query) => query.swLat < query.neLat, {
    message: "Batas selatan harus lebih kecil dari batas utara",
    path: ["neLat"],
  })
  .refine((query) => query.swLng < query.neLng, {
    message: "Batas barat harus lebih kecil dari batas timur",
    path: ["neLng"],
  });
export type PetaQuery = z.infer<typeof PetaQuery>;

/** Satu titik = satu tempat umum, berisi semua Meja publik (atau Meja privat yang saya ikuti) di sana. */
export const TitikPeta = z.object({
  tempatId: Id,
  nama: z.string(),
  alamat: z.string(),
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

/** GET /api/discover/list — isi area ATAU lat+lng ("Sekitar saya"). */
export const DaftarQuery = z
  .object({
    area: z.string().trim().min(1).max(100).optional(), // "Jakarta Selatan" atau nama kecamatan
    lat: Lintang.optional(),
    lng: Bujur.optional(),
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
    cursor: z.string().regex(/^(0|[1-9]\d{0,7})$/, "Cursor tidak valid").optional(), // offset dari nextCursor
  })
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), {
    message: "lat dan lng harus dikirim bersama",
    path: ["lat"],
  })
  .refine((query) => Boolean(query.area) || query.lat !== undefined, {
    message: "isi area atau lat+lng",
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

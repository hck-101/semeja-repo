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
    area: z.string().optional(), // "Jakarta Selatan" atau nama kecamatan
    lat: z.coerce.number().optional(),
    lng: z.coerce.number().optional(),
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
    cursor: z.string().optional(),
  })
  .refine((q) => q.area || (q.lat !== undefined && q.lng !== undefined), {
    message: "isi area atau lat+lng",
  });

export const MejaDiDaftar = MejaRingkas.extend({
  jarakMeter: z.number().int().nullable(),
  jarakPerkiraan: z.boolean(), // true untuk Meja privat: dihitung dari pusat kecamatan
});

export const KelompokGrup = z.object({
  grup: GrupRingkas,
  meja: z.array(MejaDiDaftar),
});

export const DaftarRespons = z.object({
  data: z.array(KelompokGrup),
  nextCursor: z.string().nullable(),
});
export type DaftarRespons = z.infer<typeof DaftarRespons>;

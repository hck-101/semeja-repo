/** Kontrak Dev 4: peta dan daftar Meja. */
import { z } from "zod";
import { Id, LatLng } from "./common";
import { GrupRingkas } from "./grup";
import { MejaRingkas } from "./meja";
import { AreaPrivat } from "./tempat";
import { RentangWaktu } from "./enums";

/** Batas jumlah minat dalam satu permintaan, supaya query filter tidak tumbuh tanpa batas. */
export const MAKS_MINAT_FILTER = 20;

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
  .refine((q) => q.swLat < q.neLat, { message: "Batas selatan harus di bawah batas utara", path: ["neLat"] })
  .refine((q) => q.swLng < q.neLng, { message: "Batas barat harus di sebelah kiri batas timur", path: ["neLng"] });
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
 * GET /api/discover/list — isi area ATAU lat+lng ("Sekitar saya"), boleh keduanya.
 * `area` = nama kecamatan (tabel tempat belum menyimpan kota). Dengan lat+lng daftar diurutkan dari yang
 * terdekat; hanya area → `jarakMeter` null dan urutan mengikuti waktu mulai.
 */
export const DaftarQuery = z
  .object({
    area: z.string().trim().min(1).max(80).optional(),
    lat: Lintang.optional(),
    lng: Bujur.optional(),
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
    cursor: z.string().max(200).optional(),
  })
  .refine((q) => q.area !== undefined || (q.lat !== undefined && q.lng !== undefined), {
    message: "Isi kecamatan atau aktifkan lokasi",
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

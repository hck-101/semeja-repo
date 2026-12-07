/** Kontrak Dev 4: peta dan daftar Meja. */
import { z } from "zod";
import { Id, LatLng, Timestamp } from "./common";
import { GrupRingkas } from "./grup";
import { MejaRingkas } from "./meja";
import { RentangWaktu, StatusMeja, AktivitasRundown, VisibilitasGrup } from "./enums";

const MinatIds = z.string().optional().transform((value) => (value ?? "").split(",").filter(Boolean)).pipe(z.array(Id).max(20));
const queryCoordinate = (minimum: number, maximum: number) =>
  z.string().trim().min(1).transform(Number).pipe(z.number().finite().min(minimum).max(maximum));

/** GET /api/discover/map */
export const DiscoverMapQuery = z.object({
  swLat: queryCoordinate(-90, 90),
  swLng: queryCoordinate(-180, 180),
  neLat: queryCoordinate(-90, 90),
  neLng: queryCoordinate(-180, 180),
  waktu: RentangWaktu.default("hari_ini"),
  minat: MinatIds,
}).refine((query) => query.swLat < query.neLat, {
  message: "Batas selatan harus lebih kecil dari batas utara.",
  path: ["neLat"],
}).refine((query) => query.swLng < query.neLng, {
  message: "Batas barat harus lebih kecil dari batas timur.",
  path: ["neLng"],
});
export type DiscoverMapQuery = z.infer<typeof DiscoverMapQuery>;

/** Ringkasan untuk drawer peta; data lokasi hanya ada pada titik atau area induknya. */
export const MejaRingkasPeta = z.object({
  id: Id,
  grup: z.object({ id: Id, nama: z.string(), visibilitas: VisibilitasGrup }),
  mapel: z.string(),
  topik: z.string(),
  mulaiRencana: Timestamp,
  selesaiRencana: Timestamp,
  status: StatusMeja,
  aktivitasSekarang: AktivitasRundown.nullable(),
  aktifTerakhirAt: Timestamp.nullable(),
  jumlahGabung: z.number().int().min(0),
  jumlahHadir: z.number().int().min(0),
});
export type MejaRingkasPeta = z.infer<typeof MejaRingkasPeta>;

export const TitikPeta = z.object({
  tempatId: Id,
  nama: z.string(),
  alamat: z.string(),
  lokasi: LatLng,
  meja: z.array(MejaRingkasPeta),
});
export type TitikPeta = z.infer<typeof TitikPeta>;

export const AreaPrivatPeta = z.object({
  kecamatan: z.string(),
  label: z.string(),
  pusat: LatLng,
  jumlahMeja: z.number().int().min(0),
  meja: z.array(MejaRingkasPeta),
});
export type AreaPrivatPeta = z.infer<typeof AreaPrivatPeta>;

export const DiscoverMapResponse = z.object({
  titik: z.array(TitikPeta),
  area: z.array(AreaPrivatPeta),
});
export type DiscoverMapResponse = z.infer<typeof DiscoverMapResponse>;

/** Kontrak lama dipertahankan untuk konsumen peta yang memakai PetaQuery. */
export const PetaQuery = DiscoverMapQuery;
export const PetaRespons = DiscoverMapResponse;
export type PetaRespons = DiscoverMapResponse;

/** "id1,id2" -> ["id1","id2"] */
const DaftarId = MinatIds;

/** GET /api/discover/list — isi area ATAU lat+lng ("Sekitar saya"). */
export const DaftarQuery = z
  .object({
    area: z.string().trim().min(1).max(80).optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    waktu: RentangWaktu.default("hari_ini"),
    minat: DaftarId,
    cursor: z.string().regex(/^\d{1,7}$/).optional(),
  })
  .refine((query) => Boolean(query.area) || (query.lat !== undefined && query.lng !== undefined), {
    message: "isi area atau lat+lng",
  })
  .refine((query) => (query.lat === undefined) === (query.lng === undefined), {
    message: "lat dan lng harus dikirim bersama",
  });

export const MejaDiDaftar = MejaRingkas.extend({
  jarakMeter: z.number().int().nullable(),
  jarakPerkiraan: z.boolean(),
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

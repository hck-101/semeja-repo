import "server-only";
import { z } from "zod";
import { AktivitasRundown, StatusMeja, VisibilitasGrup } from "@/contracts/enums";
import { MejaRingkas } from "@/contracts/meja";
import { LokasiMeja } from "@/contracts/tempat";

const DateValue = z.union([z.date(), z.string().datetime({ offset: true })]);

/**
 * Kolom yang sama di query peta dan daftar. Kalau lokasi_persis false, kolom tempat_* sudah NULL dari SQL
 * dan lat/lng berisi pusat kecamatan (ADR-0005).
 */
export const MejaDiscoverRow = z.object({
  meja_id: z.string().uuid(),
  grup_id: z.string().uuid(),
  grup_nama: z.string(),
  visibilitas: VisibilitasGrup,
  mapel: z.string(),
  topik: z.string(),
  mulai_rencana: DateValue,
  selesai_rencana: DateValue,
  status: StatusMeja,
  aktivitas: AktivitasRundown.nullable(),
  aktif_terakhir_at: DateValue.nullable(),
  jumlah_gabung: z.number().int().nonnegative(),
  jumlah_hadir: z.number().int().nonnegative(),
  lokasi_persis: z.boolean(),
  tempat_id: z.string().uuid(),
  tempat_place_id: z.string().nullable(),
  tempat_nama: z.string().nullable(),
  tempat_alamat: z.string().nullable(),
  tipe_utama: z.string().nullable(),
  is_publik: z.boolean().nullable(),
  kecamatan: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type MejaDiscoverRow = z.infer<typeof MejaDiscoverRow>;

function timestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function lokasiMeja(row: MejaDiscoverRow): LokasiMeja {
  if (!row.lokasi_persis) {
    return LokasiMeja.parse({
      tingkat: "area",
      area: { kecamatan: row.kecamatan, label: `Area ${row.kecamatan}`, pusat: { lat: row.lat, lng: row.lng } },
    });
  }
  return LokasiMeja.parse({
    tingkat: "persis",
    tempat: {
      id: row.tempat_id,
      placeId: row.tempat_place_id,
      nama: row.tempat_nama,
      alamat: row.tempat_alamat,
      lokasi: { lat: row.lat, lng: row.lng },
      tipeUtama: row.tipe_utama,
      isPublik: row.is_publik,
      kecamatan: row.kecamatan,
    },
  });
}

export function mejaDariRow(row: MejaDiscoverRow): MejaRingkas {
  return MejaRingkas.parse({
    id: row.meja_id,
    grup: { id: row.grup_id, nama: row.grup_nama, visibilitas: row.visibilitas },
    mapel: row.mapel,
    topik: row.topik,
    mulaiRencana: timestamp(row.mulai_rencana),
    selesaiRencana: timestamp(row.selesai_rencana),
    status: row.status,
    aktivitasSekarang: row.aktivitas,
    aktifTerakhirAt: row.aktif_terakhir_at ? timestamp(row.aktif_terakhir_at) : null,
    jumlahGabung: row.jumlah_gabung,
    jumlahHadir: row.jumlah_hadir,
    lokasi: lokasiMeja(row),
  });
}

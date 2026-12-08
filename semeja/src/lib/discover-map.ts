import "server-only";
import { z } from "zod";
import type { AreaPeta, PetaQuery, PetaRespons, TitikPeta } from "@/contracts/discover";
import { AktivitasRundown, StatusMeja, VisibilitasGrup } from "@/contracts/enums";
import { MejaRingkas } from "@/contracts/meja";
import { LokasiMeja } from "@/contracts/tempat";
import { selectDiscoverRows } from "@/lib/discover-data";
import { rentangWaktu } from "@/lib/discover-waktu";

// Batas atas supaya peta yang di-zoom jauh tidak menarik seluruh tabel; cluster tetap terbaca di angka ini.
const BATAS_MEJA_PETA = 500;

const DateValue = z.union([z.date(), z.string().datetime({ offset: true })]);

const PetaRow = z.object({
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
type PetaRow = z.infer<typeof PetaRow>;

/**
 * Lokasi persis hanya untuk Grup publik, Owner, atau anggota Grup privat (ADR-0005).
 * Selain itu nama, alamat, dan titik asli tempat dikosongkan di SQL sehingga tidak pernah sampai ke server Next.js,
 * dan koordinat diganti pusat kecamatan.
 */
const PETA_QUERY = `
WITH blocked_profiles AS (
  SELECT diblokir_id AS profile_id FROM blokir WHERE pemblokir_id = :userId
  UNION
  SELECT pemblokir_id AS profile_id FROM blokir WHERE diblokir_id = :userId
), eligible AS (
  SELECT
    m.id AS meja_id,
    m.grup_id,
    g.nama AS grup_nama,
    g.visibilitas,
    m.tempat_id,
    m.mapel,
    m.topik,
    m.mulai_rencana,
    m.selesai_rencana,
    m.status,
    active_segment.aktivitas,
    p.external_place_id,
    p.nama AS tempat_nama_asli,
    p.alamat AS tempat_alamat_asli,
    p.tipe_utama AS tipe_utama_asli,
    p.is_publik AS is_publik_asli,
    p.kecamatan,
    p.lokasi,
    p.kecamatan_pusat,
    (g.visibilitas = 'publik' OR g.owner_id = :userId OR EXISTS (
      SELECT 1 FROM grup_anggota ga WHERE ga.grup_id = g.id AND ga.profile_id = :userId
    )) AS lokasi_persis,
    (SELECT count(*)::int FROM meja_peserta mp WHERE mp.meja_id = m.id) AS jumlah_gabung,
    (SELECT count(*)::int FROM meja_peserta mp WHERE mp.meja_id = m.id AND mp.checkin_at IS NOT NULL) AS jumlah_hadir,
    GREATEST(
      m.jam_mulai_at,
      active_segment.mulai_at,
      (SELECT max(mp.checkin_at) FROM meja_peserta mp WHERE mp.meja_id = m.id)
    ) AS aktif_terakhir_at
  FROM meja m
  JOIN grup g ON g.id = m.grup_id
  JOIN tempat p ON p.id = m.tempat_id
  LEFT JOIN meja_segmen active_segment ON active_segment.id = m.segmen_aktif_id
  WHERE (
    m.status IN ('berlangsung', 'istirahat', 'jeda')
    OR (m.status = 'terjadwal' AND m.mulai_rencana >= :mulai AND m.mulai_rencana < :selesai)
  )
  AND NOT EXISTS (SELECT 1 FROM blocked_profiles bp WHERE bp.profile_id = m.host_id)
  AND (m.cohost_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM blocked_profiles bp WHERE bp.profile_id = m.cohost_id
  ))
  AND NOT EXISTS (
    SELECT 1 FROM meja_peserta mp
    JOIN blocked_profiles bp ON bp.profile_id = mp.profile_id
    WHERE mp.meja_id = m.id
  )
  AND (
    NOT :hasMinat OR EXISTS (
      SELECT 1 FROM minat i
      WHERE i.id = ANY(string_to_array(:minatIds, ',')::uuid[])
        AND position(lower(i.nama) in lower(concat_ws(' ', m.mapel, m.topik))) > 0
    )
  )
), positioned AS (
  SELECT
    e.*,
    extensions.ST_Y((CASE WHEN e.lokasi_persis THEN e.lokasi ELSE e.kecamatan_pusat END)::extensions.geometry) AS lat,
    extensions.ST_X((CASE WHEN e.lokasi_persis THEN e.lokasi ELSE e.kecamatan_pusat END)::extensions.geometry) AS lng
  FROM eligible e
)
SELECT
  meja_id,
  grup_id,
  grup_nama,
  visibilitas,
  mapel,
  topik,
  mulai_rencana,
  selesai_rencana,
  status,
  aktivitas,
  aktif_terakhir_at,
  jumlah_gabung,
  jumlah_hadir,
  lokasi_persis,
  tempat_id,
  CASE WHEN lokasi_persis THEN external_place_id END AS tempat_place_id,
  CASE WHEN lokasi_persis THEN tempat_nama_asli END AS tempat_nama,
  CASE WHEN lokasi_persis THEN tempat_alamat_asli END AS tempat_alamat,
  CASE WHEN lokasi_persis THEN tipe_utama_asli END AS tipe_utama,
  CASE WHEN lokasi_persis THEN is_publik_asli END AS is_publik,
  kecamatan,
  lat,
  lng
FROM positioned
WHERE lat BETWEEN :swLat AND :neLat
  AND lng BETWEEN :swLng AND :neLng
ORDER BY mulai_rencana ASC, meja_id ASC
LIMIT :limit`;

function timestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function labelArea(kecamatan: string): string {
  return `Area ${kecamatan}`;
}

function lokasiMeja(row: PetaRow): LokasiMeja {
  if (!row.lokasi_persis) {
    return LokasiMeja.parse({
      tingkat: "area",
      area: { kecamatan: row.kecamatan, label: labelArea(row.kecamatan), pusat: { lat: row.lat, lng: row.lng } },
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

function mejaDari(row: PetaRow): MejaRingkas {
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

export async function loadDiscoverMap(input: PetaQuery, userId: string): Promise<PetaRespons> {
  const rentang = rentangWaktu(input.waktu, new Date());
  const rows = await selectDiscoverRows(PETA_QUERY, PetaRow, {
    userId,
    mulai: rentang.mulai.toISOString(),
    selesai: rentang.selesai.toISOString(),
    hasMinat: input.minat.length > 0,
    minatIds: input.minat.join(","),
    swLat: input.swLat,
    swLng: input.swLng,
    neLat: input.neLat,
    neLng: input.neLng,
    limit: BATAS_MEJA_PETA,
  });

  const titikPerTempat = new Map<string, TitikPeta>();
  const areaPerKecamatan = new Map<string, AreaPeta>();

  for (const row of rows) {
    const meja = mejaDari(row);

    if (meja.lokasi.tingkat === "persis") {
      const { tempat } = meja.lokasi;
      const titik = titikPerTempat.get(tempat.id)
        ?? { tempatId: tempat.id, nama: tempat.nama, alamat: tempat.alamat, lokasi: tempat.lokasi, meja: [] };
      titik.meja.push(meja);
      titikPerTempat.set(tempat.id, titik);
      continue;
    }

    const kunci = meja.lokasi.area.kecamatan.toLocaleLowerCase("id");
    const area = areaPerKecamatan.get(kunci) ?? { ...meja.lokasi.area, jumlahMeja: 0, meja: [] };
    area.meja.push(meja);
    area.jumlahMeja += 1;
    areaPerKecamatan.set(kunci, area);
  }

  return { titik: [...titikPerTempat.values()], area: [...areaPerKecamatan.values()] };
}

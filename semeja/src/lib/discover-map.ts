import "server-only";
import type { AreaPeta, PetaQuery, PetaRespons, TitikPeta } from "@/contracts/discover";
import { selectDiscoverRows } from "@/lib/discover-data";
import { MejaDiscoverRow, mejaDariRow } from "@/lib/discover-meja";
import { rentangWaktu } from "@/lib/discover-waktu";

// Batas atas supaya peta yang di-zoom jauh tidak menarik seluruh tabel; cluster tetap terbaca di angka ini.
const BATAS_MEJA_PETA = 500;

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

export async function loadDiscoverMap(input: PetaQuery, userId: string): Promise<PetaRespons> {
  const rentang = rentangWaktu(input.waktu, new Date());
  const rows = await selectDiscoverRows(PETA_QUERY, MejaDiscoverRow, {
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
    const meja = mejaDariRow(row);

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

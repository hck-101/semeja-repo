import "server-only";
import { z } from "zod";
import type { DaftarQuery, DaftarRespons, KelompokGrup } from "@/contracts/discover";
import { GrupRingkas } from "@/contracts/grup";
import { selectDiscoverRows } from "@/lib/discover-data";
import { MejaDiscoverRow, mejaDariRow } from "@/lib/discover-meja";
import { rentangWaktu } from "@/lib/discover-waktu";

const PAGE_SIZE = 20;

const DaftarRow = MejaDiscoverRow.extend({
  jumlah_anggota: z.number().int().nonnegative(),
  jarak_meter: z.number().int().nonnegative().nullable(),
});

/**
 * Aturan privasi dan blokir sama dengan PETA_QUERY di discover-map.ts. Jarak Meja privat non-anggota dihitung dari
 * pusat kecamatan, jadi klien menampilkannya sebagai perkiraan.
 */
const DAFTAR_QUERY = `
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
    (SELECT count(*)::int FROM grup_anggota ga WHERE ga.grup_id = g.id) AS jumlah_anggota,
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
    CASE WHEN e.lokasi_persis THEN e.lokasi ELSE e.kecamatan_pusat END AS titik
  FROM eligible e
)
SELECT
  meja_id,
  grup_id,
  grup_nama,
  visibilitas,
  jumlah_anggota,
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
  extensions.ST_Y(titik::extensions.geometry) AS lat,
  extensions.ST_X(titik::extensions.geometry) AS lng,
  CASE WHEN :hasOrigin THEN round(extensions.ST_Distance(
    extensions.ST_SetSRID(extensions.ST_MakePoint(:lng, :lat), 4326)::extensions.geography,
    titik
  ))::int END AS jarak_meter
FROM positioned
WHERE (:area IS NULL OR position(:area in lower(
  CASE WHEN lokasi_persis THEN concat_ws(' ', kecamatan, tempat_alamat_asli) ELSE kecamatan END
)) > 0)
ORDER BY jarak_meter ASC NULLS LAST, mulai_rencana ASC, meja_id ASC
LIMIT :limit OFFSET :offset`;

export async function loadDiscoverList(input: DaftarQuery, userId: string): Promise<DaftarRespons> {
  const rentang = rentangWaktu(input.waktu, new Date());
  const offset = Number(input.cursor ?? "0");
  const hasOrigin = input.lat !== undefined && input.lng !== undefined;
  const rows = await selectDiscoverRows(DAFTAR_QUERY, DaftarRow, {
    userId,
    mulai: rentang.mulai.toISOString(),
    selesai: rentang.selesai.toISOString(),
    area: input.area?.toLocaleLowerCase("id") ?? null,
    hasMinat: input.minat.length > 0,
    minatIds: input.minat.join(","),
    hasOrigin,
    lat: input.lat ?? 0,
    lng: input.lng ?? 0,
    limit: PAGE_SIZE + 1,
    offset,
  });

  // Ambil satu baris lebih untuk tahu masih ada halaman berikutnya tanpa query count terpisah.
  const hasMore = rows.length > PAGE_SIZE;
  const kelompokPerGrup = new Map<string, KelompokGrup>();

  for (const row of rows.slice(0, PAGE_SIZE)) {
    const kelompok = kelompokPerGrup.get(row.grup_id) ?? {
      grup: GrupRingkas.parse({
        id: row.grup_id,
        nama: row.grup_nama,
        fotoUrl: null,
        visibilitas: row.visibilitas,
        jumlahAnggota: row.jumlah_anggota,
      }),
      meja: [],
    };
    kelompok.meja.push({ ...mejaDariRow(row), jarakMeter: row.jarak_meter, jarakPerkiraan: !row.lokasi_persis });
    kelompokPerGrup.set(row.grup_id, kelompok);
  }

  return {
    data: [...kelompokPerGrup.values()],
    nextCursor: hasMore ? String(offset + PAGE_SIZE) : null,
  };
}

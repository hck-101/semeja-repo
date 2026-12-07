import "server-only";
import { z } from "zod";
import { DaftarQuery, DaftarRespons } from "@/contracts/discover";
import { GrupRingkas } from "@/contracts/grup";
import { AktivitasRundown, StatusMeja, VisibilitasGrup } from "@/contracts/enums";
import { MejaRingkas } from "@/contracts/meja";
import { AreaPrivat, LokasiMeja } from "@/contracts/tempat";
import { selectDiscoverRows } from "@/lib/discover-data";

const PAGE_SIZE = 20;
const DateValue = z.union([z.date(), z.string().datetime({ offset: true })]);

const DiscoverListRow = z.object({
  meja_id: z.string().uuid(),
  grup_id: z.string().uuid(),
  grup_nama: z.string(),
  visibilitas: VisibilitasGrup,
  jumlah_anggota: z.number().int().nonnegative(),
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
  jarak_meter: z.number().int().nonnegative().nullable(),
});

type DiscoverListRow = z.infer<typeof DiscoverListRow>;

const LIST_QUERY = `
WITH blocked_profiles AS (
  SELECT diblokir_id AS profile_id FROM blokir WHERE pemblokir_id = :userId
  UNION
  SELECT pemblokir_id AS profile_id FROM blokir WHERE diblokir_id = :userId
), eligible AS (
  SELECT
    m.id AS meja_id,
    m.grup_id,
    g.owner_id,
    g.nama AS grup_nama,
    g.visibilitas,
    m.host_id,
    m.cohost_id,
    m.tempat_id,
    m.mapel,
    m.topik,
    m.mulai_rencana,
    m.selesai_rencana,
    m.status,
    m.jam_mulai_at,
    active_segment.aktivitas,
    active_segment.mulai_at AS aktivitas_mulai_at,
    p.external_place_id AS tempat_place_id,
    p.nama AS tempat_nama_asli,
    p.alamat AS tempat_alamat_asli,
    p.tipe_utama,
    p.is_publik,
    p.kecamatan,
    p.lokasi,
    p.kecamatan_pusat,
    (g.visibilitas = 'publik' OR g.owner_id = :userId OR EXISTS (
      SELECT 1 FROM grup_anggota ga
      WHERE ga.grup_id = g.id AND ga.profile_id = :userId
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
    (:waktu = 'sekarang' AND m.status IN ('berlangsung', 'istirahat', 'jeda'))
    OR (:waktu = 'hari_ini' AND (
      m.status IN ('berlangsung', 'istirahat', 'jeda')
      OR (m.status = 'terjadwal' AND m.mulai_rencana >= :mulai AND m.mulai_rencana < :selesai)
    ))
    OR (:waktu = 'minggu_ini' AND (
      m.status IN ('berlangsung', 'istirahat', 'jeda')
      OR (m.status = 'terjadwal' AND m.mulai_rencana >= :mulai AND m.mulai_rencana < :selesai)
    ))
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
)
SELECT
  e.meja_id,
  e.grup_id,
  e.grup_nama,
  e.visibilitas,
  e.jumlah_anggota,
  e.mapel,
  e.topik,
  e.mulai_rencana,
  e.selesai_rencana,
  e.status,
  e.aktivitas,
  e.aktif_terakhir_at,
  e.jumlah_gabung,
  e.jumlah_hadir,
  e.lokasi_persis,
  e.tempat_id,
  CASE WHEN e.lokasi_persis THEN e.tempat_place_id END AS tempat_place_id,
  CASE WHEN e.lokasi_persis THEN e.tempat_nama_asli END AS tempat_nama,
  CASE WHEN e.lokasi_persis THEN e.tempat_alamat_asli END AS tempat_alamat,
  CASE WHEN e.lokasi_persis THEN e.tipe_utama END AS tipe_utama,
  CASE WHEN e.lokasi_persis THEN e.is_publik END AS is_publik,
  e.kecamatan,
  CASE WHEN e.lokasi_persis THEN extensions.ST_Y(e.lokasi::extensions.geometry) ELSE extensions.ST_Y(e.kecamatan_pusat::extensions.geometry) END AS lat,
  CASE WHEN e.lokasi_persis THEN extensions.ST_X(e.lokasi::extensions.geometry) ELSE extensions.ST_X(e.kecamatan_pusat::extensions.geometry) END AS lng,
  CASE WHEN :hasOrigin THEN round(extensions.ST_Distance(
    extensions.ST_SetSRID(extensions.ST_MakePoint(:lng, :lat), 4326)::extensions.geography,
    CASE WHEN e.lokasi_persis THEN e.lokasi ELSE e.kecamatan_pusat END
  ))::int END AS jarak_meter
FROM eligible e
WHERE (:area IS NULL OR position(:area in lower(
  CASE WHEN e.lokasi_persis THEN concat_ws(' ', e.kecamatan, e.tempat_alamat_asli) ELSE e.kecamatan END
)) > 0)
ORDER BY jarak_meter ASC NULLS LAST, e.mulai_rencana ASC, e.meja_id ASC
LIMIT :limit OFFSET :offset`;

function timestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function buildMeja(row: DiscoverListRow) {
  const lokasi = row.lokasi_persis
    ? LokasiMeja.parse({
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
      })
    : LokasiMeja.parse({
        tingkat: "area",
        area: AreaPrivat.parse({
          kecamatan: row.kecamatan,
          label: `Area ${row.kecamatan}`,
          pusat: { lat: row.lat, lng: row.lng },
        }),
      });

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
    lokasi,
  });
}

export async function loadDiscoverList(
  input: z.infer<typeof DaftarQuery>,
  userId: string,
): Promise<z.infer<typeof DaftarRespons>> {
  const now = new Date();
  const start = input.waktu === "sekarang" ? now : input.waktu === "hari_ini" ? startOfWibDay(now) : now;
  const end = input.waktu === "sekarang" ? now : input.waktu === "hari_ini"
    ? new Date(start.getTime() + 24 * 60 * 60 * 1000)
    : new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const offset = Number(input.cursor ?? "0");
  const hasOrigin = input.lat !== undefined && input.lng !== undefined;
  const rows = await selectDiscoverRows(
    LIST_QUERY,
    DiscoverListRow,
    {
      userId,
      waktu: input.waktu,
      mulai: start.toISOString(),
      selesai: end.toISOString(),
      area: input.area?.toLocaleLowerCase("id") ?? null,
      hasMinat: input.minat.length > 0,
      minatIds: input.minat.join(","),
      hasOrigin,
      lat: input.lat ?? 0,
      lng: input.lng ?? 0,
      limit: PAGE_SIZE + 1,
      offset,
    },
  );

  const hasMore = rows.length > PAGE_SIZE;
  const page = rows.slice(0, PAGE_SIZE);
  const groups = new Map<string, z.infer<typeof DaftarRespons>["data"][number]>();
  for (const row of page) {
    const group = groups.get(row.grup_id) ?? {
      grup: GrupRingkas.parse({
        id: row.grup_id,
        nama: row.grup_nama,
        fotoUrl: null,
        visibilitas: row.visibilitas,
        jumlahAnggota: row.jumlah_anggota,
      }),
      meja: [],
    };
    group.meja.push({
      ...buildMeja(row),
      jarakMeter: row.jarak_meter,
      jarakPerkiraan: !row.lokasi_persis,
    });
    groups.set(row.grup_id, group);
  }

  return {
    data: [...groups.values()],
    nextCursor: hasMore ? String(offset + PAGE_SIZE) : null,
  };
}

function startOfWibDay(now: Date): Date {
  const wibDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate()) - 7 * 60 * 60 * 1000);
}

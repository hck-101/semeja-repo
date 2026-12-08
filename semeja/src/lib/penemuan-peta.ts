import "server-only";
import { QueryTypes } from "sequelize";
import type { AktivitasRundown, AreaPeta, MejaRingkas, PetaQuery, PetaRespons, StatusMeja, TitikPeta } from "@/contracts";
import { sequelize } from "./db";
import { rentangPenemuan } from "./penemuan-waktu";

/** Status Meja yang jamnya sedang hidup; dipakai filter "sekarang" dan selalu ikut di filter lain. */
const STATUS_BERJALAN = ["berlangsung", "istirahat", "jeda"];

type BarisPeta = {
  id: string;
  grup_id: string;
  grup_nama: string;
  grup_visibilitas: "publik" | "privat";
  mapel: string;
  topik: string;
  mulai_rencana: Date;
  selesai_rencana: Date;
  status: StatusMeja;
  aktivitas_sekarang: AktivitasRundown | null;
  jumlah_gabung: string;
  jumlah_hadir: string;
  aktif_terakhir_at: Date | null;
  boleh_persis: boolean;
  kecamatan: string;
  pusat_lat: number;
  pusat_lng: number;
  // Kolom berikut null untuk non-anggota Grup privat: dikosongkan di SQL, bukan di TypeScript (ADR-0005).
  tempat_id: string | null;
  tempat_place_id: string | null;
  tempat_nama: string | null;
  tempat_alamat: string | null;
  tempat_tipe_utama: string | null;
  tempat_is_publik: boolean | null;
  tempat_lat: number | null;
  tempat_lng: number | null;
};

/**
 * Meja yang boleh dilihat di dalam batas layar peta.
 *
 * Privasi (ADR-0005): alamat dan titik asli hanya ikut jika Grup publik, saya anggota Grup,
 * atau saya sudah bergabung di Meja itu. Selain itu SQL mengirim null dan klien hanya
 * menerima kecamatan beserta pusatnya.
 *
 * Filter blokir memakai tabel `blokir` milik Dev 5; Meja disembunyikan jika saya saling blokir
 * dengan Host, co-host, atau peserta mana pun (catatan terbuka di docs/catatandev4.md).
 */
export async function ambilPeta(query: PetaQuery, userId: string): Promise<PetaRespons> {
  const rentang = rentangPenemuan(query.waktu);
  const polaMinat = await polaNamaMinat(query.minat);
  if (query.minat.length > 0 && polaMinat.length === 0) return { titik: [], area: [] };

  const bind: unknown[] = [userId, query.swLng, query.swLat, query.neLng, query.neLat];
  const syaratWaktu = rentang.hanyaBerjalan
    ? "m.status = any($6)"
    : "(m.status = any($6) or (m.mulai_rencana >= $7 and m.mulai_rencana < $8))";
  bind.push(STATUS_BERJALAN);
  if (!rentang.hanyaBerjalan) bind.push(rentang.mulai, rentang.selesai);

  const syaratMinat = polaMinat.length > 0 ? `and (m.mapel ilike any($${bind.length + 1}) or m.topik ilike any($${bind.length + 1}))` : "";
  if (polaMinat.length > 0) bind.push(polaMinat);

  const baris = await sequelize.query<BarisPeta>(
    `with kandidat as (
       select
         m.id, m.mapel, m.topik, m.mulai_rencana, m.selesai_rencana, m.status,
         g.id as grup_id, g.nama as grup_nama, g.visibilitas as grup_visibilitas,
         sa.aktivitas as aktivitas_sekarang,
         jumlah.gabung as jumlah_gabung,
         jumlah.hadir as jumlah_hadir,
         greatest(m.jam_mulai_at, segmen.terakhir_mulai) as aktif_terakhir_at,
         (g.visibilitas = 'publik' or anggota.profile_id is not null or saya.profile_id is not null) as boleh_persis,
         t.id as tempat_id, t.external_place_id as tempat_place_id, t.nama as tempat_nama,
         t.alamat as tempat_alamat, t.tipe_utama as tempat_tipe_utama, t.is_publik as tempat_is_publik,
         t.lokasi as tempat_lokasi, t.kecamatan, t.kecamatan_pusat
       from meja m
       join grup g on g.id = m.grup_id
       join tempat t on t.id = m.tempat_id
       left join grup_anggota anggota on anggota.grup_id = g.id and anggota.profile_id = $1
       left join meja_peserta saya on saya.meja_id = m.id and saya.profile_id = $1
       left join meja_segmen sa on sa.id = m.segmen_aktif_id
       left join lateral (
         select count(*) as gabung, count(mp.checkin_at) as hadir
         from meja_peserta mp where mp.meja_id = m.id
       ) jumlah on true
       left join lateral (
         select max(ms.mulai_at) as terakhir_mulai
         from meja_segmen ms where ms.meja_id = m.id
       ) segmen on true
       where m.status not in ('selesai', 'dibatalkan')
         and ${syaratWaktu}
         ${syaratMinat}
         and not exists (
           select 1 from blokir b
           where (b.pemblokir_id = $1 and b.diblokir_id in (m.host_id, m.cohost_id))
              or (b.diblokir_id = $1 and b.pemblokir_id in (m.host_id, m.cohost_id))
         )
         and not exists (
           select 1 from meja_peserta mp
           join blokir b
             on (b.pemblokir_id = $1 and b.diblokir_id = mp.profile_id)
             or (b.diblokir_id = $1 and b.pemblokir_id = mp.profile_id)
           where mp.meja_id = m.id
         )
     )
     select
       id, grup_id, grup_nama, grup_visibilitas, mapel, topik, mulai_rencana, selesai_rencana,
       status, aktivitas_sekarang, jumlah_gabung, jumlah_hadir, aktif_terakhir_at, boleh_persis, kecamatan,
       extensions.st_y(kecamatan_pusat::extensions.geometry) as pusat_lat,
       extensions.st_x(kecamatan_pusat::extensions.geometry) as pusat_lng,
       case when boleh_persis then tempat_id end as tempat_id,
       case when boleh_persis then tempat_place_id end as tempat_place_id,
       case when boleh_persis then tempat_nama end as tempat_nama,
       case when boleh_persis then tempat_alamat end as tempat_alamat,
       case when boleh_persis then tempat_tipe_utama end as tempat_tipe_utama,
       case when boleh_persis then tempat_is_publik end as tempat_is_publik,
       case when boleh_persis then extensions.st_y(tempat_lokasi::extensions.geometry) end as tempat_lat,
       case when boleh_persis then extensions.st_x(tempat_lokasi::extensions.geometry) end as tempat_lng
     from kandidat
     where extensions.st_intersects(
       case when boleh_persis then tempat_lokasi else kecamatan_pusat end,
       extensions.st_makeenvelope($2, $3, $4, $5, 4326)::extensions.geography
     )
     order by mulai_rencana`,
    { bind, type: QueryTypes.SELECT },
  );

  return kelompokkan(baris);
}

/** Nama minat menjadi pola ILIKE. Tabel `meja` belum punya kolom minat, jadi filter mencocokkan teks mapel/topik. */
async function polaNamaMinat(minatIds: string[]): Promise<string[]> {
  if (minatIds.length === 0) return [];
  const baris = await sequelize.query<{ nama: string }>(
    "select nama from minat where id = any($1)",
    { bind: [minatIds], type: QueryTypes.SELECT },
  );
  return baris.map((m) => `%${m.nama}%`);
}

function kelompokkan(baris: BarisPeta[]): PetaRespons {
  const titik = new Map<string, TitikPeta>();
  const area = new Map<string, AreaPeta>();

  for (const row of baris) {
    const meja = keMejaRingkas(row);

    if (row.tempat_id && row.tempat_nama && row.tempat_lat !== null && row.tempat_lng !== null) {
      const ada = titik.get(row.tempat_id);
      if (ada) {
        ada.meja.push(meja);
        continue;
      }
      titik.set(row.tempat_id, {
        tempatId: row.tempat_id,
        nama: row.tempat_nama,
        lokasi: { lat: row.tempat_lat, lng: row.tempat_lng },
        meja: [meja],
      });
      continue;
    }

    const ada = area.get(row.kecamatan);
    if (ada) {
      ada.meja.push(meja);
      ada.jumlahMeja += 1;
      continue;
    }
    area.set(row.kecamatan, {
      kecamatan: row.kecamatan,
      label: `Area ${row.kecamatan}`,
      pusat: { lat: row.pusat_lat, lng: row.pusat_lng },
      jumlahMeja: 1,
      meja: [meja],
    });
  }

  return { titik: [...titik.values()], area: [...area.values()] };
}

function keMejaRingkas(row: BarisPeta): MejaRingkas {
  return {
    id: row.id,
    grup: { id: row.grup_id, nama: row.grup_nama, visibilitas: row.grup_visibilitas },
    mapel: row.mapel,
    topik: row.topik,
    mulaiRencana: row.mulai_rencana.toISOString(),
    selesaiRencana: row.selesai_rencana.toISOString(),
    status: row.status,
    aktivitasSekarang: row.aktivitas_sekarang,
    jumlahGabung: Number(row.jumlah_gabung),
    jumlahHadir: Number(row.jumlah_hadir),
    aktifTerakhirAt: row.aktif_terakhir_at ? row.aktif_terakhir_at.toISOString() : null,
    lokasi: keLokasi(row),
  };
}

function keLokasi(row: BarisPeta): MejaRingkas["lokasi"] {
  if (row.tempat_id && row.tempat_place_id && row.tempat_nama && row.tempat_alamat !== null && row.tempat_lat !== null && row.tempat_lng !== null) {
    return {
      tingkat: "persis",
      tempat: {
        id: row.tempat_id,
        placeId: row.tempat_place_id,
        nama: row.tempat_nama,
        alamat: row.tempat_alamat,
        lokasi: { lat: row.tempat_lat, lng: row.tempat_lng },
        tipeUtama: row.tempat_tipe_utama,
        isPublik: row.tempat_is_publik ?? false,
        kecamatan: row.kecamatan,
      },
    };
  }

  return {
    tingkat: "area",
    area: { kecamatan: row.kecamatan, label: `Area ${row.kecamatan}`, pusat: { lat: row.pusat_lat, lng: row.pusat_lng } },
  };
}

import "server-only";
import { QueryTypes } from "sequelize";
import type { AktivitasRundown, MejaRingkas, RentangWaktu, StatusMeja } from "@/contracts";
import { sequelize } from "./db";
import { variasiNamaDaerah } from "./daerah-tempat.cjs";
import { rentangPenemuan } from "./penemuan-waktu";

/** Status Meja yang jamnya sedang hidup; dipakai filter "sekarang" dan selalu ikut di filter lain. */
const STATUS_BERJALAN = ["berlangsung", "istirahat", "jeda"];

export type BarisMeja = {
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

/** CTE `kandidat` beserta parameternya. `$1` selalu id pengguna; pemanggil menambah parameternya di belakang. */
export type KandidatPenemuan = { sql: string; bind: unknown[] };

/**
 * Meja yang boleh muncul di penemuan (peta dan daftar), sebelum disaring per tampilan.
 *
 * Privasi (ADR-0005): `boleh_persis` benar jika Grup publik, saya anggota Grup, atau saya sudah
 * bergabung di Meja itu. Kolom lokasi mentah tetap ada di CTE untuk hitungan jarak dan batas layar,
 * tetapi hanya KOLOM_MEJA yang boleh dikirim ke klien.
 *
 * Filter blokir memakai tabel `blokir` milik Dev 5; Meja disembunyikan jika saya saling blokir
 * dengan Host, co-host, atau peserta mana pun (catatan terbuka di docs/catatandev4.md).
 *
 * Mengembalikan null jika filter minat tidak cocok dengan minat mana pun, supaya pemanggil
 * langsung menjawab kosong tanpa query.
 */
export async function kandidatPenemuan(
  userId: string,
  waktu: RentangWaktu,
  minatIds: string[],
  area?: string,
  minatTeks?: string,
): Promise<KandidatPenemuan | null> {
  const polaMinat = await polaNamaMinat(minatIds);
  if (minatIds.length > 0 && polaMinat.length === 0) return null;

  const rentang = rentangPenemuan(waktu);
  const bind: unknown[] = [userId, STATUS_BERJALAN];

  let syaratWaktu = "m.status = any($2)";
  if (!rentang.hanyaBerjalan) {
    bind.push(rentang.mulai, rentang.selesai);
    syaratWaktu = "(m.status = any($2) or (m.mulai_rencana >= $3 and m.mulai_rencana < $4))";
  }

  let syaratMinat = "";
  if (polaMinat.length > 0) {
    bind.push(polaMinat);
    syaratMinat = `and (m.mapel ilike any($${bind.length}) or m.topik ilike any($${bind.length}))`;
  }

  let syaratMinatTeks = "";
  if (minatTeks) {
    bind.push(minatTeks);
    const kataKunci = `lower($${bind.length}::text)`;
    syaratMinatTeks = `and (strpos(lower(m.mapel), ${kataKunci}) > 0 or strpos(lower(m.topik), ${kataKunci}) > 0)`;
  }

  let syaratArea = "";
  if (area) {
    const daerah = variasiNamaDaerah(area);
    const n = bind.push(daerah.kecamatan, daerah.kotaKabupaten, daerah.provinsi);
    syaratArea = `and (lower(t.kecamatan) = $${n - 2}
      or lower(t.kota_kabupaten) = any($${n - 1}::text[])
      or lower(t.provinsi) = any($${n}::text[]))`;
  }

  const sql = `kandidat as (
       select
         m.id, m.mapel, m.topik, m.mulai_rencana, m.selesai_rencana, m.status,
         g.id as grup_id, g.nama as grup_nama, g.visibilitas as grup_visibilitas,
         sa.aktivitas as aktivitas_sekarang,
         jumlah.gabung as jumlah_gabung,
         jumlah.hadir as jumlah_hadir,
         greatest(m.jam_mulai_at, segmen.terakhir_mulai) as aktif_terakhir_at,
         (g.visibilitas = 'publik' or anggota.profile_id is not null or saya.profile_id is not null) as boleh_persis,
         (saya.profile_id is not null or m.host_id = $1 or coalesce(m.cohost_id = $1, false)) as saya_terlibat,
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
         ${syaratMinatTeks}
         ${syaratArea}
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
     )`;

  return { sql, bind };
}

/** Kolom yang boleh keluar dari CTE `kandidat`: lokasi persis dikosongkan jika `boleh_persis` salah. */
export const KOLOM_MEJA = `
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
       case when boleh_persis then extensions.st_x(tempat_lokasi::extensions.geometry) end as tempat_lng`;

/** Titik yang dipakai untuk jarak dan batas layar: tempat asli jika boleh, selain itu pusat kecamatan. */
export const LOKASI_TERLIHAT = "case when boleh_persis then tempat_lokasi else kecamatan_pusat end";

/** Nama minat menjadi pola ILIKE. Tabel `meja` belum punya kolom minat, jadi filter mencocokkan teks mapel/topik. */
async function polaNamaMinat(minatIds: string[]): Promise<string[]> {
  if (minatIds.length === 0) return [];
  const baris = await sequelize.query<{ nama: string }>(
    "select nama from minat where id = any($1)",
    { bind: [minatIds], type: QueryTypes.SELECT },
  );
  return baris.map(({ nama }) => `%${nama.replace(/[\\%_]/g, "\\$&")}%`);
}

export function keMejaRingkas(row: BarisMeja): MejaRingkas {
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

function keLokasi(row: BarisMeja): MejaRingkas["lokasi"] {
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

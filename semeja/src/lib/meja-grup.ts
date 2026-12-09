/**
 * Daftar Meja per Grup untuk tab Meja di detail Grup (Dev 2). Server-only.
 * Bentuk tiap item mengikuti `MejaRingkas` (sama seperti peta/daftar penemuan),
 * memakai pemeta `keMejaRingkas` milik Dev 4 supaya formatnya tidak bercabang.
 */
import "server-only";
import { QueryTypes } from "sequelize";
import type { MejaGrup } from "@/contracts";
import { sequelize } from "./db";
import { type BarisMeja, keMejaRingkas } from "./penemuan-bersama";

/** Batas riwayat yang dikirim; Meja lama tetap bisa dibuka lewat link langsung. */
const BATAS_RIWAYAT = 20;

/**
 * SELECT dasar Meja satu Grup, kolomnya sesuai `BarisMeja`.
 * `boleh_persis` selalu true: endpoint ini hanya untuk anggota Grup, dan anggota boleh melihat
 * lokasi persis Meja Grupnya (ADR-0005). `$1` = id Grup, `$2` = id pengguna (untuk filter blokir).
 */
const SELECT_MEJA_GRUP = `
  select
    m.id, m.mapel, m.topik, m.mulai_rencana, m.selesai_rencana, m.status,
    g.id as grup_id, g.nama as grup_nama, g.visibilitas as grup_visibilitas,
    sa.aktivitas as aktivitas_sekarang,
    jumlah.gabung as jumlah_gabung,
    jumlah.hadir as jumlah_hadir,
    greatest(m.jam_mulai_at, segmen.terakhir_mulai) as aktif_terakhir_at,
    true as boleh_persis,
    t.kecamatan,
    extensions.st_y(t.kecamatan_pusat::extensions.geometry) as pusat_lat,
    extensions.st_x(t.kecamatan_pusat::extensions.geometry) as pusat_lng,
    t.id as tempat_id, t.external_place_id as tempat_place_id, t.nama as tempat_nama,
    t.alamat as tempat_alamat, t.tipe_utama as tempat_tipe_utama, t.is_publik as tempat_is_publik,
    extensions.st_y(t.lokasi::extensions.geometry) as tempat_lat,
    extensions.st_x(t.lokasi::extensions.geometry) as tempat_lng
  from meja m
  join grup g on g.id = m.grup_id
  join tempat t on t.id = m.tempat_id
  left join meja_segmen sa on sa.id = m.segmen_aktif_id
  left join lateral (
    select count(*) as gabung, count(mp.checkin_at) as hadir
    from meja_peserta mp where mp.meja_id = m.id
  ) jumlah on true
  left join lateral (
    select max(ms.mulai_at) as terakhir_mulai
    from meja_segmen ms where ms.meja_id = m.id
  ) segmen on true
  where m.grup_id = $1
    -- Sama seperti penemuan: Meja disembunyikan jika saya saling blokir dengan Host, co-host, atau peserta.
    and not exists (
      select 1 from blokir b
      where (b.pemblokir_id = $2 and b.diblokir_id in (m.host_id, m.cohost_id))
         or (b.diblokir_id = $2 and b.pemblokir_id in (m.host_id, m.cohost_id))
    )
    and not exists (
      select 1 from meja_peserta mp
      join blokir b
        on (b.pemblokir_id = $2 and b.diblokir_id = mp.profile_id)
        or (b.diblokir_id = $2 and b.pemblokir_id = mp.profile_id)
      where mp.meja_id = m.id
    )`;

/**
 * Ambil Meja akan datang (terjadwal/sedang berjalan) dan riwayat (selesai/dibatalkan) satu Grup.
 * Izin dicek di route (`wajibAnggota`), bukan di sini.
 * @param grupId Id Grup.
 * @param userId Id pengguna login, untuk menyaring Meja yang melibatkan pengguna yang saling blokir.
 * @returns `MejaGrup`.
 */
export async function daftarMejaGrup(grupId: string, userId: string): Promise<MejaGrup> {
  const [akanDatang, riwayat] = await Promise.all([
    sequelize.query<BarisMeja>(
      `${SELECT_MEJA_GRUP}
         and m.status not in ('selesai', 'dibatalkan')
       order by m.mulai_rencana asc, m.id asc`,
      { bind: [grupId, userId], type: QueryTypes.SELECT },
    ),
    sequelize.query<BarisMeja>(
      `${SELECT_MEJA_GRUP}
         and m.status in ('selesai', 'dibatalkan')
       order by m.mulai_rencana desc, m.id desc
       limit $3`,
      { bind: [grupId, userId, BATAS_RIWAYAT], type: QueryTypes.SELECT },
    ),
  ]);

  return { akanDatang: akanDatang.map(keMejaRingkas), riwayat: riwayat.map(keMejaRingkas) };
}

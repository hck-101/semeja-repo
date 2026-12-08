// Dev 3 · Fungsi tutup_meja_otomatis() dijalankan pg_cron setiap menit (ADR-0007). Setelah meja, study-sessions, dan notifikasi.

// Selesai otomatis 60 menit setelah selesai_rencana (sama dengan aksi "selesai" di clock.ts), batal otomatis 30 menit setelah mulai_rencana tanpa check-in
const FUNGSI = `
create or replace function public.tutup_meja_otomatis() returns void
language plpgsql
set search_path = public, pg_temp
as $fn$
declare
  m record;
  detik_now integer := floor(extract(epoch from now()))::integer;
  lama integer;
  total integer;
  detik_meja integer;
begin
  for m in
    select mj.* from meja mj
    where now() >= mj.selesai_rencana + interval '60 minutes'
      and (
        mj.status in ('berlangsung', 'istirahat', 'jeda')
        or (mj.status = 'terjadwal' and exists (select 1 from meja_peserta p where p.meja_id = mj.id and p.checkin_at is not null))
      )
    for update skip locked
  loop
    lama := case when m.istirahat_sejak is null then 0 else greatest(0, detik_now - floor(extract(epoch from m.istirahat_sejak))::integer) end;
    total := m.total_istirahat_detik + lama;
    update meja_segmen
      set status = 'selesai', selesai_at = now(), jeda_detik = jeda_detik + case when m.status = 'jeda' then lama else 0 end
      where id = m.segmen_aktif_id;
    update meja
      set status = 'selesai', istirahat_sejak = null, total_istirahat_detik = total, selesai_at = now(), segmen_aktif_id = null
      where id = m.id;
    detik_meja := case when m.jam_mulai_at is null then 0 else greatest(0, detik_now - floor(extract(epoch from m.jam_mulai_at))::integer - total) end;
    with pulang as (
      update meja_peserta p
        set pulang_at = now(), durasi_detik = greatest(0, detik_meja - p.meja_detik_saat_checkin)
        where p.meja_id = m.id and p.checkin_at is not null and p.pulang_at is null
        returning p.profile_id, p.checkin_at, p.durasi_detik
    )
    insert into study_sessions (profile_id, sumber, meja_id, mulai_at, selesai_at, durasi_detik)
    select profile_id, 'meja'::sumber_sesi, m.id, checkin_at, now(), durasi_detik from pulang;
  end loop;

  for m in
    select mj.* from meja mj
    where mj.status = 'terjadwal'
      and now() >= mj.mulai_rencana + interval '30 minutes'
      and not exists (select 1 from meja_peserta p where p.meja_id = mj.id and p.checkin_at is not null)
    for update skip locked
  loop
    update meja set status = 'dibatalkan' where id = m.id;
    insert into notifikasi (profile_id, jenis, data)
    select r.penerima, 'meja_batal', jsonb_build_object('mejaId', m.id, 'grupNama', g.nama, 'topik', m.topik, 'otomatis', true, 'alasan', null)
    from (select p.profile_id as penerima from meja_peserta p where p.meja_id = m.id union select m.host_id union select m.cohost_id) r
    cross join (select nama from grup where id = m.grup_id) g
    where r.penerima is not null;
    if to_regprocedure('realtime.send(jsonb, text, text, boolean)') is not null then
      begin
        execute 'select realtime.send($1, $2, $3, false)'
          using jsonb_build_object('tipe', 'dibatalkan', 'alasan', null), 'dibatalkan', 'meja:' || m.id;
      exception when others then
        raise warning 'Broadcast dibatalkan ke meja:% gagal: %', m.id, sqlerrm;
      end;
    end if;
  end loop;
end
$fn$`;

// Hanya pg_cron (role postgres) yang menjalankan; anon/authenticated Supabase tidak boleh memanggil lewat RPC
const CABUT_IZIN = `
do $$ begin
  revoke all on function public.tutup_meja_otomatis() from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on function public.tutup_meja_otomatis() from anon; end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on function public.tutup_meja_otomatis() from authenticated; end if;
end $$`;

// Dilewati jika extension pg_cron tidak ada (database lokal/uji)
const JADWALKAN = `
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tutup-meja-otomatis', '* * * * *', 'select public.tutup_meja_otomatis()');
  end if;
end $$`;

const HAPUS_JADWAL = `
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'tutup-meja-otomatis') then
      perform cron.unschedule('tutup-meja-otomatis');
    end if;
  end if;
end $$`;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const sql of [FUNGSI, CABUT_IZIN, JADWALKAN]) await queryInterface.sequelize.query(sql, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(HAPUS_JADWAL, { transaction });
      await queryInterface.sequelize.query("drop function if exists public.tutup_meja_otomatis()", { transaction });
    });
  },
};

// Dev 2 · View leaderboard_grup (ERD, ADR-0008, US-17).
// Total waktu belajar tiap orang di Meja-Meja satu Grup, per minggu kalender (Senin 00:00 WIB).
// Hanya Meja berstatus 'selesai' dan peserta yang sudah check-in (durasi_detik terisi).
// Urutan: WAJIB setelah migrasi meja (20261208100000).

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Minggu dihitung dari selesai_at dalam zona WIB: date_trunc('week') di Postgres selalu mulai Senin.
      // Hasilnya dikembalikan ke timestamptz supaya bisa dibandingkan langsung dengan `mulai` dari API.
      // security_invoker: view memakai hak pemanggil, jadi RLS tabel meja/meja_peserta tetap berlaku
      // dan view ini ikut tertutup dari REST API Supabase (tanpa ini view berjalan dengan hak pemiliknya).
      await queryInterface.sequelize.query(
        `create view leaderboard_grup with (security_invoker = true) as
         select m.grup_id,
                p.profile_id,
                date_trunc('week', m.selesai_at at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta' as minggu,
                sum(p.durasi_detik)::int as detik,
                count(*)::int as jumlah_meja
           from meja_peserta p
           join meja m on m.id = p.meja_id
          where m.status = 'selesai'
            and p.checkin_at is not null
            and p.durasi_detik is not null
          group by m.grup_id, p.profile_id, minggu`,
        { transaction },
      );
      // Lapisan kedua: role REST Supabase tidak boleh membaca view ini sama sekali (ADR-0014).
      // Dicek dulu karena Postgres lokal (bukan Supabase) tidak punya role anon/authenticated.
      await queryInterface.sequelize.query(
        `do $$ begin
           revoke all on leaderboard_grup from public;
           if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on leaderboard_grup from anon; end if;
           if exists (select 1 from pg_roles where rolname = 'authenticated') then revoke all on leaderboard_grup from authenticated; end if;
         end $$`,
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("drop view if exists leaderboard_grup");
  },
};

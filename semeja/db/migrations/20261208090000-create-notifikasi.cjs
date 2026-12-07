// Dev 4 · Tabel notifikasi. Harus jalan setelah migrasi profiles (Dev 1) karena profile_id merujuk tabel itu.
// Bentuk kolom data per jenis ada di DataNotifikasi (src/contracts/moderasi.ts).

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql) => queryInterface.sequelize.query(sql, { transaction });

      await q(`
        create table notifikasi (
          id uuid primary key default gen_random_uuid(),
          profile_id uuid not null references profiles (id) on delete cascade on update cascade,
          jenis text not null,
          data jsonb not null default '{}'::jsonb,
          dibaca boolean not null default false,
          created_at timestamptz not null default now()
        )
      `);

      // Daftar notifikasi dibaca terbaru dulu dengan cursor (created_at, id).
      await q("create index notifikasi_profile_terbaru_idx on notifikasi (profile_id, created_at desc, id desc)");
      // Hitungan lonceng dipanggil di setiap pindah halaman, jadi hanya baris belum dibaca yang diindeks.
      await q("create index notifikasi_belum_dibaca_idx on notifikasi (profile_id) where not dibaca");

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await q("alter table notifikasi enable row level security");
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("drop table if exists notifikasi");
  },
};

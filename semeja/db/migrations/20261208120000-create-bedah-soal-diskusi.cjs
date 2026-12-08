// Dev 4 · Konten Challenge Bedah soal dan Diskusi (ADR-0015). Harus jalan setelah migrasi meja (Dev 3)
// karena segmen_id merujuk meja_segmen. Nama tabel dan kolom id/segmen_id dipakai model di src/models/terkait-meja.ts.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql) => queryInterface.sequelize.query(sql, { transaction });

      // unique (segmen_id, urutan) sekaligus menjadi index untuk membaca konten satu segmen.
      await q(`
        create table bedah_soal_item (
          id uuid primary key default gen_random_uuid(),
          segmen_id uuid not null references meja_segmen (id) on delete cascade on update cascade,
          urutan integer not null check (urutan >= 1),
          soal text not null check (btrim(soal) <> ''),
          jawaban text not null check (btrim(jawaban) <> ''),
          dibuka_at timestamptz,
          created_at timestamptz not null default now(),
          unique (segmen_id, urutan)
        )
      `);

      await q(`
        create table diskusi_pemantik (
          id uuid primary key default gen_random_uuid(),
          segmen_id uuid not null references meja_segmen (id) on delete cascade on update cascade,
          urutan integer not null check (urutan >= 1),
          teks text not null check (btrim(teks) <> ''),
          created_at timestamptz not null default now(),
          unique (segmen_id, urutan)
        )
      `);

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await q("alter table bedah_soal_item enable row level security");
      await q("alter table diskusi_pemantik enable row level security");
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("drop table if exists diskusi_pemantik, bedah_soal_item");
  },
};

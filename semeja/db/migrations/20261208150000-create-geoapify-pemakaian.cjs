// Dev 4 · Penghitung pemakaian kredit Geoapify per hari (kuota gratis 3.000 kredit/hari, ADR-0011).
// Geoapify tidak menyediakan header sisa kredit, jadi server menghitung sendiri setiap panggilan.
// Tanggal memakai UTC karena jam reset kuota Geoapify tidak didokumentasikan.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql) => queryInterface.sequelize.query(sql, { transaction });

      // Satu baris per (tanggal, jenis); setiap panggilan menambah jumlah lewat upsert.
      await q(`
        create table geoapify_pemakaian (
          tanggal date not null,
          jenis text not null,
          jumlah integer not null default 0 check (jumlah >= 0),
          diperbarui_at timestamptz not null default now(),
          primary key (tanggal, jenis)
        )
      `);

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; hanya server yang membaca dan menulis (ADR-0014).
      await q("alter table geoapify_pemakaian enable row level security");
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("drop table if exists geoapify_pemakaian");
  },
};

// Dev 3 · RLS menyala TANPA policy: tabel Meja tertutup dari REST API Supabase (anon key); izin dicek di API route (ADR-0014)

const TABEL = ["meja", "meja_segmen", "meja_peserta"];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    for (const t of TABEL) await queryInterface.sequelize.query(`alter table "${t}" enable row level security`);
  },

  async down(queryInterface) {
    for (const t of TABEL) await queryInterface.sequelize.query(`alter table "${t}" disable row level security`);
  },
};

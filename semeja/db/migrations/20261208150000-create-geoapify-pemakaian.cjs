// Dev 4 · Penghitung pemakaian kredit Geoapify per hari (kuota gratis 3.000 kredit/hari, ADR-0011).
// Geoapify tidak menyediakan header sisa kredit, jadi server menghitung sendiri setiap panggilan.
// Tanggal memakai UTC karena jam reset kuota Geoapify tidak didokumentasikan.
// Nama constraint ditulis eksplisit sama dengan nama otomatis Postgres di versi SQL lama,
// supaya skema database yang sudah dimigrasi tetap identik.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  /**
   * Membuat tabel geoapify_pemakaian beserta check dan RLS, dalam satu transaksi.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @param {typeof import('sequelize')} Sequelize
   * @returns {Promise<void>}
   */
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Satu baris per (tanggal, jenis); setiap panggilan menambah jumlah lewat upsert.
      await queryInterface.createTable(
        "geoapify_pemakaian",
        {
          tanggal: { type: Sequelize.DATEONLY, allowNull: false, primaryKey: true },
          jenis: { type: Sequelize.TEXT, allowNull: false, primaryKey: true },
          jumlah: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          diperbarui_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );

      await queryInterface.addConstraint("geoapify_pemakaian", {
        type: "check",
        name: "geoapify_pemakaian_jumlah_check",
        fields: ["jumlah"],
        where: Sequelize.literal("jumlah >= 0"),
        transaction,
      });

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; hanya server yang membaca dan menulis (ADR-0014).
      await queryInterface.sequelize.query("alter table geoapify_pemakaian enable row level security", { transaction });
    });
  },

  /**
   * Menghapus tabel geoapify_pemakaian dalam transaksi.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @returns {Promise<void>}
   */
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("geoapify_pemakaian", { transaction });
    });
  },
};

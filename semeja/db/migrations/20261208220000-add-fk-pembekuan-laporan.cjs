// Dev 2 · FK grup_pembekuan.laporan_id → laporan (dijanjikan di migrasi grup 20261208090000).
// Urutan: WAJIB setelah migrasi moderasi Dev 5 (20261208190000-create-moderasi) yang membuat tabel laporan.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    // SET NULL: jika laporan terhapus (misal Grup dihapus), riwayat pembekuan tetap ada tanpa rujukan laporan.
    await queryInterface.addConstraint("grup_pembekuan", {
      type: "foreign key",
      name: "grup_pembekuan_laporan_id_fkey",
      fields: ["laporan_id"],
      references: { table: "laporan", field: "id" },
      onDelete: "SET NULL",
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint("grup_pembekuan", "grup_pembekuan_laporan_id_fkey");
  },
};

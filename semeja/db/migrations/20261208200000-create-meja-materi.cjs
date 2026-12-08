// Dev 2 · Tabel Materi Meja: meja_materi (ERD, US-25). Item Rak yang dilampirkan Host ke sebuah Meja.
// Urutan: WAJIB setelah migrasi meja (20261208100000) dan rak (20261208190000) karena merujuk ke keduanya.
// Aturan "item Rak harus dari Grup yang sama dengan Meja" dicek di API (src/lib/rak.ts), bukan di sini.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Lampiran ikut terhapus jika Meja-nya dihapus, atau item Rak-nya dihapus dari Rak.
      await queryInterface.createTable(
        "meja_materi",
        {
          meja_id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            references: { model: "meja", key: "id" },
            onDelete: "CASCADE",
          },
          rak_item_id: {
            type: Sequelize.UUID,
            primaryKey: true,
            allowNull: false,
            references: { model: "rak_item", key: "id" },
            onDelete: "CASCADE",
          },
          urutan: { type: Sequelize.INTEGER, allowNull: false },
        },
        { transaction },
      );

      // Urutan tampil di halaman Meja unik per Meja.
      await queryInterface.addConstraint("meja_materi", {
        type: "unique",
        name: "meja_materi_urutan_unik",
        fields: ["meja_id", "urutan"],
        transaction,
      });
      // Dipakai FK cascade saat item Rak dihapus (PK gabungan diawali meja_id, jadi tidak membantu).
      await queryInterface.addIndex("meja_materi", ["rak_item_id"], { name: "meja_materi_rak_item_idx", transaction });

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table meja_materi enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("meja_materi");
  },
};

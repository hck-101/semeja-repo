// Dev 4 · Tabel tempat: cache hasil Geoapify (ADR-0011). Harus jalan sebelum migrasi meja karena meja.tempat_id merujuk tabel ini.
// Tipe kolom geografi ditulis lengkap dengan schema karena PostGIS dipasang di schema "extensions" (lihat migrasi fondasi).

/** Tipe PostGIS untuk titik lat/lng (WGS 84). Sequelize.GEOGRAPHY tidak menyertakan schema "extensions". */
const GEOGRAPHY_POINT = "extensions.geography(Point, 4326)";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "tempat",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          external_place_id: { type: Sequelize.TEXT, allowNull: false, unique: true },
          nama: { type: Sequelize.TEXT, allowNull: false },
          alamat: { type: Sequelize.TEXT, allowNull: false },
          lokasi: { type: GEOGRAPHY_POINT, allowNull: false },
          tipe_utama: { type: Sequelize.TEXT },
          is_publik: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          kecamatan: { type: Sequelize.TEXT, allowNull: false },
          kecamatan_pusat: { type: GEOGRAPHY_POINT, allowNull: false },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );

      // Peta mencari tempat di dalam batas layar; resolve mencari pusat kecamatan yang sudah tersimpan.
      await queryInterface.addIndex("tempat", ["lokasi"], { name: "tempat_lokasi_gist", using: "gist", transaction });
      await queryInterface.addIndex("tempat", [Sequelize.fn("lower", Sequelize.col("kecamatan"))], {
        name: "tempat_kecamatan_idx",
        transaction,
      });

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table tempat enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("tempat");
  },
};

// Dev 5 · Blokir antar pengguna dan laporan ke Owner Grup (US-14, ADR-0012).
// Tabel blokir sudah dibaca kode lain (peta, profil, notifikasi), jadi nama kolom jangan diubah.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const keProfil = { type: Sequelize.UUID, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" };
    const createdAt = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") };

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "blokir",
        {
          pemblokir_id: { ...keProfil, primaryKey: true },
          diblokir_id: { ...keProfil, primaryKey: true },
          created_at: createdAt,
        },
        { transaction },
      );
      // Untuk cek "apakah saya diblokir orang lain" (kolom kedua PK).
      await queryInterface.addIndex("blokir", ["diblokir_id"], { name: "blokir_diblokir_idx", transaction });

      await queryInterface.createTable(
        "laporan",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          grup_id: { type: Sequelize.UUID, allowNull: false, references: { model: "grup", key: "id" }, onDelete: "CASCADE" },
          pelapor_id: { ...keProfil, allowNull: false },
          target_jenis: { type: "target_laporan", allowNull: false },
          target_id: { type: Sequelize.UUID, allowNull: false }, // user, meja, atau rak_item: tanpa FK karena jenisnya berbeda-beda
          alasan: { type: Sequelize.TEXT, allowNull: false }, // nilai dari AlasanLaporan di moderasi.ts
          detail: { type: Sequelize.TEXT },
          status: { type: "status_laporan", allowNull: false, defaultValue: "baru" },
          tindakan: { type: "tindakan_laporan" },
          ditangani_oleh: { type: Sequelize.UUID, references: { model: "profiles", key: "id" }, onDelete: "SET NULL" },
          catatan_owner: { type: Sequelize.TEXT },
          created_at: createdAt,
        },
        { transaction },
      );
      // Owner membuka daftar laporan Grup per status.
      await queryInterface.addIndex("laporan", ["grup_id", "status"], { name: "laporan_grup_status_idx", transaction });

      // RLS tanpa policy: tertutup dari REST Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table blokir enable row level security", { transaction });
      await queryInterface.sequelize.query("alter table laporan enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("laporan", { transaction });
      await queryInterface.dropTable("blokir", { transaction });
    });
  },
};

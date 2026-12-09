// Dev 4 · Tabel notifikasi. Harus jalan setelah migrasi akun Dev 1 (tabel profiles) karena profile_id merujuk ke sana.
// Bentuk kolom data per jenis ada di DataNotifikasi (src/contracts/moderasi.ts).
// jenis disimpan sebagai text, bukan enum: daftar jenis masih bertambah selama fitur dev lain masuk,
// dan nilainya sudah divalidasi Zod (JenisNotifikasi) sebelum ditulis.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "notifikasi",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          // Cascade: notifikasi ikut terhapus jika profil penerimanya dihapus.
          profile_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: { model: "profiles", key: "id" },
            onDelete: "CASCADE",
            onUpdate: "CASCADE",
          },
          jenis: { type: Sequelize.TEXT, allowNull: false },
          data: { type: Sequelize.JSONB, allowNull: false, defaultValue: Sequelize.literal("'{}'::jsonb") },
          dibaca: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );

      // Daftar notifikasi dibaca terbaru dulu dengan cursor (created_at, id).
      await queryInterface.addIndex("notifikasi", [
        "profile_id",
        { name: "created_at", order: "DESC" },
        { name: "id", order: "DESC" },
      ], { name: "notifikasi_profile_terbaru_idx", transaction });

      // Hitungan lonceng dipanggil di setiap pindah halaman, jadi hanya baris belum dibaca yang diindeks.
      await queryInterface.addIndex("notifikasi", ["profile_id"], {
        name: "notifikasi_belum_dibaca_idx",
        where: { dibaca: false },
        transaction,
      });

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table notifikasi enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("notifikasi");
  },
};

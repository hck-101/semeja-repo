// Dev 3 · Tabel meja, meja_segmen, meja_peserta (enum dari 20261206000000-fondasi; grup, profiles, tempat harus sudah ada)

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const uuidBaru = () => ({ type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") });
    const ref = (model, onDelete) => ({ references: { model, key: "id" }, onDelete, onUpdate: "CASCADE" });
    const dibuat = () => ({ type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") });

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "meja",
        {
          id: uuidBaru(),
          grup_id: { type: Sequelize.UUID, allowNull: false, ...ref("grup", "CASCADE") },
          host_id: { type: Sequelize.UUID, allowNull: false, ...ref("profiles", "CASCADE") },
          cohost_id: { type: Sequelize.UUID, ...ref("profiles", "SET NULL") },
          tempat_id: { type: Sequelize.UUID, allowNull: false, ...ref("tempat", "RESTRICT") },
          mapel: { type: Sequelize.TEXT, allowNull: false },
          topik: { type: Sequelize.TEXT, allowNull: false },
          mulai_rencana: { type: Sequelize.DATE, allowNull: false },
          selesai_rencana: { type: Sequelize.DATE, allowNull: false },
          patokan_teks: Sequelize.TEXT,
          patokan_foto_path: Sequelize.TEXT,
          suasana: Sequelize.TEXT,
          status: { type: "status_meja", allowNull: false, defaultValue: "terjadwal" },
          jam_mulai_at: Sequelize.DATE,
          istirahat_sejak: Sequelize.DATE,
          total_istirahat_detik: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          segmen_aktif_id: Sequelize.UUID,
          selesai_at: Sequelize.DATE,
          alasan_batal: Sequelize.TEXT,
          catatan_host: Sequelize.TEXT,
          qr_secret: { type: Sequelize.TEXT, allowNull: false }, // diisi model (crypto), tidak pernah dikirim ke klien
          created_at: dibuat(),
        },
        { transaction },
      );

      await queryInterface.createTable(
        "meja_segmen",
        {
          id: uuidBaru(),
          meja_id: { type: Sequelize.UUID, allowNull: false, ...ref("meja", "CASCADE") },
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          aktivitas: { type: "aktivitas_rundown", allowNull: false },
          catatan: Sequelize.TEXT,
          durasi_rencana_menit: { type: Sequelize.INTEGER, allowNull: false },
          status: { type: "status_segmen", allowNull: false, defaultValue: "menunggu" },
          mulai_at: Sequelize.DATE,
          selesai_at: Sequelize.DATE,
          jeda_detik: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          topik: Sequelize.TEXT, // topik segmen Challenge (ADR-0015)
          sumber_konten: { type: "sumber_konten" },
          indeks_tampil: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          created_at: dibuat(),
        },
        { transaction },
      );

      // FK belakangan karena meja dan meja_segmen saling merujuk
      await queryInterface.addConstraint("meja", {
        type: "foreign key",
        name: "meja_segmen_aktif_id_fkey",
        fields: ["segmen_aktif_id"],
        references: { table: "meja_segmen", field: "id" },
        onDelete: "SET NULL",
        transaction,
      });

      await queryInterface.createTable(
        "meja_peserta",
        {
          meja_id: { type: Sequelize.UUID, primaryKey: true, ...ref("meja", "CASCADE") },
          profile_id: { type: Sequelize.UUID, primaryKey: true, ...ref("profiles", "CASCADE") },
          gabung_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
          checkin_at: Sequelize.DATE,
          meja_detik_saat_checkin: Sequelize.INTEGER,
          pulang_at: Sequelize.DATE,
          durasi_detik: Sequelize.INTEGER,
          kalimat: Sequelize.TEXT,
          created_at: dibuat(),
        },
        { transaction },
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("meja_peserta", { transaction });
      await queryInterface.removeConstraint("meja", "meja_segmen_aktif_id_fkey", { transaction });
      await queryInterface.dropTable("meja_segmen", { transaction });
      await queryInterface.dropTable("meja", { transaction });
    });
  },
};

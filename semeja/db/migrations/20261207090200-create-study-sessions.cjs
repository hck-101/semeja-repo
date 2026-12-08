module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "study_sessions",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          profile_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: { model: "profiles", key: "id" },
            onDelete: "CASCADE",
          },
          sumber: { type: "sumber_sesi", allowNull: false },
          topic_id: {
            type: Sequelize.UUID,
            references: { model: "topics", key: "id" },
            onDelete: "SET NULL",
          },
          // FK ditambahkan setelah migrasi Dev 3 membuat tabel meja.
          meja_id: { type: Sequelize.UUID },
          mode: { type: "mode_timer" },
          durasi_rencana_menit: { type: Sequelize.INTEGER },
          mulai_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
          selesai_at: { type: Sequelize.DATE },
          durasi_detik: { type: Sequelize.INTEGER },
        },
        { transaction },
      );

      await queryInterface.addConstraint("study_sessions", {
        fields: ["mulai_at", "selesai_at", "durasi_detik"],
        name: "study_sessions_waktu_valid",
        type: "check",
        where: Sequelize.literal(`
          (selesai_at IS NULL AND durasi_detik IS NULL)
          OR (selesai_at IS NOT NULL AND selesai_at >= mulai_at AND durasi_detik IS NOT NULL AND durasi_detik >= 0)
        `),
        transaction,
      });
      await queryInterface.addIndex("study_sessions", ["profile_id"], {
        name: "study_sessions_satu_solo_aktif",
        unique: true,
        where: { sumber: "solo", selesai_at: null },
        transaction,
      });
      await queryInterface.addIndex("study_sessions", ["profile_id", "mulai_at"], {
        name: "study_sessions_profile_mulai_idx",
        transaction,
      });
      await queryInterface.sequelize.query("alter table study_sessions enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("study_sessions");
  },
};

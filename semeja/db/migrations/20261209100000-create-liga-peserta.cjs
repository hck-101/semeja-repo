module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("liga_peserta", {
        minggu: { type: Sequelize.DATEONLY, primaryKey: true },
        profile_id: {
          type: Sequelize.UUID,
          primaryKey: true,
          references: { model: "profiles", key: "id" },
          onDelete: "CASCADE",
        },
        tingkat: { type: Sequelize.INTEGER, allowNull: false },
        kursi: { type: Sequelize.INTEGER, allowNull: false },
        perpindahan: { type: Sequelize.SMALLINT },
      }, { transaction });
      await queryInterface.addIndex("liga_peserta", ["minggu", "tingkat", "kursi"], {
        unique: true, name: "liga_peserta_kursi_unik", transaction,
      });
      await queryInterface.addIndex("liga_peserta", ["profile_id", "minggu"], {
        name: "liga_peserta_profil_minggu_idx", transaction,
      });
      await queryInterface.addConstraint("liga_peserta", {
        fields: ["minggu", "tingkat", "kursi", "perpindahan"],
        type: "check",
        name: "liga_peserta_nilai_valid",
        where: Sequelize.literal("extract(isodow from minggu) = 1 and tingkat > 0 and kursi > 0 and coalesce(perpindahan, 0) between -1 and 1"),
        transaction,
      });
      await queryInterface.sequelize.query("alter table liga_peserta enable row level security", { transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("liga_peserta");
  },
};

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "topics",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          profile_id: {
            type: Sequelize.UUID,
            allowNull: false,
            references: { model: "profiles", key: "id" },
            onDelete: "CASCADE",
          },
          nama: { type: Sequelize.STRING(40), allowNull: false },
          warna: { type: Sequelize.STRING(7), allowNull: false, defaultValue: "#6DCCBD" },
          urutan: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        },
        { transaction },
      );

      await queryInterface.addConstraint("topics", {
        fields: ["warna"],
        name: "topics_format_warna",
        type: "check",
        where: Sequelize.literal("warna ~ '^#[0-9A-Fa-f]{6}$'"),
        transaction,
      });
      await queryInterface.addIndex("topics", ["profile_id", "urutan"], {
        name: "topics_profile_urutan_idx",
        transaction,
      });
      await queryInterface.sequelize.query("alter table topics enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("topics");
  },
};

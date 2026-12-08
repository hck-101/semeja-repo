module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "profiles",
        {
          id: {
            type: Sequelize.UUID,
            primaryKey: true,
            references: { model: { schema: "auth", tableName: "users" }, key: "id" },
            onDelete: "CASCADE",
          },
          nama: { type: Sequelize.STRING(60), allowNull: false },
          username: { type: Sequelize.STRING(20), allowNull: false, unique: true },
          tanggal_lahir: { type: Sequelize.DATEONLY, allowNull: false },
          pendidikan: { type: Sequelize.STRING(60) },
          bio: { type: Sequelize.STRING(160) },
        },
        { transaction },
      );

      await queryInterface.addConstraint("profiles", {
        fields: ["tanggal_lahir"],
        name: "profiles_usia_minimum",
        type: "check",
        where: Sequelize.literal("tanggal_lahir <= ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date - INTERVAL '18 years')::date"),
        transaction,
      });
      await queryInterface.addConstraint("profiles", {
        fields: ["username"],
        name: "profiles_format_username",
        type: "check",
        where: Sequelize.literal("username ~ '^[a-z0-9_.]{3,20}$'"),
        transaction,
      });

      await queryInterface.createTable(
        "minat",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          nama: { type: Sequelize.TEXT, allowNull: false, unique: true },
        },
        { transaction },
      );

      await queryInterface.createTable(
        "profile_minat",
        {
          profile_id: {
            type: Sequelize.UUID,
            primaryKey: true,
            references: { model: "profiles", key: "id" },
            onDelete: "CASCADE",
          },
          minat_id: {
            type: Sequelize.UUID,
            primaryKey: true,
            references: { model: "minat", key: "id" },
            onDelete: "CASCADE",
          },
        },
        { transaction },
      );

      const minatAwal = ["English", "Matematika", "UTBK", "Desain UI", "Pemrograman", "Fisika"];
      await queryInterface.bulkInsert("minat", minatAwal.map((nama) => ({ nama })), { transaction });

      await queryInterface.sequelize.query("alter table profiles enable row level security", { transaction });
      await queryInterface.sequelize.query("alter table minat enable row level security", { transaction });
      await queryInterface.sequelize.query("alter table profile_minat enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("profile_minat", { transaction });
      await queryInterface.dropTable("minat", { transaction });
      await queryInterface.dropTable("profiles", { transaction });
    });
  },
};

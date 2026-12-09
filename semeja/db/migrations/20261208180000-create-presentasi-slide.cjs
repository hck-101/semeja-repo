module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable("presentasi_slide", {
        id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
        segmen_id: {
          type: Sequelize.UUID,
          allowNull: false,
          references: { model: "meja_segmen", key: "id" },
          onDelete: "CASCADE",
          onUpdate: "CASCADE",
        },
        urutan: { type: Sequelize.INTEGER, allowNull: false },
        judul: { type: Sequelize.TEXT, allowNull: false },
        poin: { type: Sequelize.JSONB, allowNull: false },
        catatan_pembicara: { type: Sequelize.TEXT },
        created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
      }, { transaction });

      await queryInterface.addConstraint("presentasi_slide", {
        type: "unique",
        name: "presentasi_slide_segmen_id_urutan_key",
        fields: ["segmen_id", "urutan"],
        transaction,
      });
      await queryInterface.addConstraint("presentasi_slide", {
        type: "check",
        name: "presentasi_slide_isi_valid",
        fields: ["urutan", "judul", "poin"],
        where: Sequelize.literal(`urutan >= 1 AND btrim(judul) <> '' AND CASE
          WHEN jsonb_typeof(poin) = 'array' THEN jsonb_array_length(poin) BETWEEN 1 AND 6
            AND NOT jsonb_path_exists(poin, '$[*] ? (@.type() != "string")')
          ELSE false END`),
        transaction,
      });
      await queryInterface.sequelize.query("alter table presentasi_slide enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("presentasi_slide");
  },
};

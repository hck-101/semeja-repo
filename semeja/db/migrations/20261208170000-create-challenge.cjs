// Dev 5 · Konten Challenge Flashcard dan Quiz (ADR-0015). Jalan setelah migrasi meja karena merujuk meja_segmen.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const id = { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") };
    // Konten ikut terhapus kalau segmennya dihapus.
    const segmenId = { type: Sequelize.UUID, allowNull: false, references: { model: "meja_segmen", key: "id" }, onDelete: "CASCADE" };

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "flashcards",
        {
          id,
          segmen_id: segmenId,
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          depan: { type: Sequelize.TEXT, allowNull: false },
          belakang: { type: Sequelize.TEXT, allowNull: false },
        },
        { transaction },
      );

      await queryInterface.createTable(
        "quiz_soal",
        {
          id,
          segmen_id: segmenId,
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          pertanyaan: { type: Sequelize.TEXT, allowNull: false },
          pilihan: { type: Sequelize.JSONB, allowNull: false }, // 2–4 teks
          jawaban_benar: { type: Sequelize.INTEGER, allowNull: false }, // indeks di pilihan
          pembahasan: { type: Sequelize.TEXT },
        },
        { transaction },
      );

      await queryInterface.createTable(
        "quiz_jawaban",
        {
          soal_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "quiz_soal", key: "id" }, onDelete: "CASCADE" },
          profile_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
          pilihan: { type: Sequelize.INTEGER, allowNull: false },
          benar: { type: Sequelize.BOOLEAN, allowNull: false },
          dijawab_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );

      // Satu urutan per segmen; sekaligus index untuk membaca konten satu segmen.
      for (const tabel of ["flashcards", "quiz_soal"]) {
        await queryInterface.addIndex(tabel, ["segmen_id", "urutan"], { name: `${tabel}_segmen_urutan_key`, unique: true, transaction });
      }

      // RLS tanpa policy: tertutup dari REST Supabase; izin dicek di API route (ADR-0014).
      for (const tabel of ["flashcards", "quiz_soal", "quiz_jawaban"]) {
        await queryInterface.sequelize.query(`alter table ${tabel} enable row level security`, { transaction });
      }
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("quiz_jawaban", { transaction });
      await queryInterface.dropTable("quiz_soal", { transaction });
      await queryInterface.dropTable("flashcards", { transaction });
    });
  },
};

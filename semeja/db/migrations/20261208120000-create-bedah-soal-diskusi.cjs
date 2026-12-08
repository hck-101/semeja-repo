// Dev 4 · Konten Challenge Bedah soal dan Diskusi (ADR-0015). Harus jalan setelah migrasi meja (Dev 3)
// karena segmen_id merujuk meja_segmen. Nama tabel dan kolom id/segmen_id dipakai model di src/models/terkait-meja.ts.
// Nama constraint ditulis eksplisit sama dengan nama otomatis Postgres di versi SQL lama,
// supaya skema database yang sudah dimigrasi tetap identik.

// [tabel, nama, kolom yang diperiksa, syarat]
const CHECK = [
  ["bedah_soal_item", "bedah_soal_item_urutan_check", ["urutan"], "urutan >= 1"],
  ["bedah_soal_item", "bedah_soal_item_soal_check", ["soal"], "btrim(soal) <> ''"],
  ["bedah_soal_item", "bedah_soal_item_jawaban_check", ["jawaban"], "btrim(jawaban) <> ''"],
  ["diskusi_pemantik", "diskusi_pemantik_urutan_check", ["urutan"], "urutan >= 1"],
  ["diskusi_pemantik", "diskusi_pemantik_teks_check", ["teks"], "btrim(teks) <> ''"],
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  /**
   * Membuat tabel bedah_soal_item dan diskusi_pemantik beserta constraint dan RLS, dalam satu transaksi.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @param {typeof import('sequelize')} Sequelize
   * @returns {Promise<void>}
   */
  async up(queryInterface, Sequelize) {
    const id = { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") };
    const createdAt = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") };
    // Konten ikut terhapus bersama segmennya.
    const keSegmen = {
      type: Sequelize.UUID,
      allowNull: false,
      references: { model: "meja_segmen", key: "id" },
      onDelete: "CASCADE",
      onUpdate: "CASCADE",
    };

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "bedah_soal_item",
        {
          id,
          segmen_id: keSegmen,
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          soal: { type: Sequelize.TEXT, allowNull: false },
          jawaban: { type: Sequelize.TEXT, allowNull: false },
          dibuka_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );

      await queryInterface.createTable(
        "diskusi_pemantik",
        {
          id,
          segmen_id: keSegmen,
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          teks: { type: Sequelize.TEXT, allowNull: false },
          created_at: createdAt,
        },
        { transaction },
      );

      for (const [tabel, name, fields, syarat] of CHECK) {
        await queryInterface.addConstraint(tabel, { type: "check", name, fields, where: Sequelize.literal(syarat), transaction });
      }

      // unique (segmen_id, urutan) sekaligus menjadi index untuk membaca konten satu segmen.
      for (const tabel of ["bedah_soal_item", "diskusi_pemantik"]) {
        await queryInterface.addConstraint(tabel, {
          type: "unique",
          name: `${tabel}_segmen_id_urutan_key`,
          fields: ["segmen_id", "urutan"],
          transaction,
        });
      }

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table bedah_soal_item enable row level security", { transaction });
      await queryInterface.sequelize.query("alter table diskusi_pemantik enable row level security", { transaction });
    });
  },

  /**
   * Menghapus kedua tabel dengan urutan terbalik dari up(), dalam satu transaksi.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @returns {Promise<void>}
   */
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.dropTable("diskusi_pemantik", { transaction });
      await queryInterface.dropTable("bedah_soal_item", { transaction });
    });
  },
};

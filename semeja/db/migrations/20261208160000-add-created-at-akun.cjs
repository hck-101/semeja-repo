// Dev 1 (perbaikan oleh ketua) · Tambah created_at ke profiles, minat, profile_minat, topics,
// study_sessions sesuai docs/erd.md. Migrasi baru, bukan edit migrasi lama, karena migrasi lama
// mungkin sudah dijalankan di database bersama.

// Tabel Dev 1 yang dibuat tanpa created_at (migrasi create-akun, create-topics, create-study-sessions).
const TABEL = ["profiles", "minat", "profile_minat", "topics", "study_sessions"];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  /**
   * Menambahkan kolom created_at ke setiap tabel di TABEL dalam satu transaksi,
   * supaya kalau satu tabel gagal, tidak ada tabel yang setengah berubah.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @param {typeof import('sequelize')} Sequelize
   * @returns {Promise<void>}
   */
  async up(queryInterface, Sequelize) {
    // allowNull: false butuh default: tanpa default, addColumn gagal pada tabel yang sudah berisi data.
    // Default now() mengisi baris LAMA dengan waktu saat migrasi ini dijalankan (bukan waktu asli
    // barisnya dibuat, karena data itu tidak pernah tersimpan). Baris baru terisi otomatis oleh database,
    // jadi model (timestamps: false) dan query yang sudah ada tidak perlu diubah.
    const createdAt = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") };

    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const t of TABEL) await queryInterface.addColumn(t, "created_at", createdAt, { transaction });
    });
  },

  /**
   * Menghapus kembali kolom created_at, urutan terbalik dari up(), dalam satu transaksi.
   * @param {import('sequelize').QueryInterface} queryInterface
   * @returns {Promise<void>}
   */
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const t of [...TABEL].reverse()) await queryInterface.removeColumn(t, "created_at", { transaction });
    });
  },
};

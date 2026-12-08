// Dev 5 · Ringkasan materi AI di Review Meja (P2). Dibuat Host lewat POST /api/ai/summary, dibaca semua peserta.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn("meja", "ringkasan_ai", { type: Sequelize.TEXT, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn("meja", "ringkasan_ai");
  },
};

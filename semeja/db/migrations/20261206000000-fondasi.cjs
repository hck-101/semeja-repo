// Fondasi: extension dan enum bersama. Tabel fitur dibuat di file migrasi sendiri.
// Isi enum harus sama dengan src/contracts/enums.ts.

const ENUM = {
  sumber_sesi: ["solo", "meja"],
  mode_timer: ["pomodoro", "kustom"],
  visibilitas_grup: ["publik", "privat"],
  peran_grup: ["owner", "anggota"],
  status_permintaan: ["pending", "diterima", "ditolak"],
  jenis_rak: ["link", "file"],
  status_meja: ["terjadwal", "berlangsung", "istirahat", "jeda", "selesai", "dibatalkan"],
  status_segmen: ["menunggu", "berjalan", "selesai", "dilewati"],
  aktivitas_rundown: ["belajar_mandiri", "istirahat", "flashcard", "quiz", "presentasi", "bedah_soal", "diskusi"],
  sumber_konten: ["manual", "ai"],
  target_laporan: ["user", "meja", "rak_item"],
  status_laporan: ["baru", "ditinjau", "selesai"],
  tindakan_laporan: ["abaikan", "hapus_konten", "bekukan"],
};

module.exports = {
  async up(queryInterface) {
    const q = (sql) => queryInterface.sequelize.query(sql);
    await q("create extension if not exists postgis with schema extensions");
    await q("create extension if not exists pg_cron");
    for (const [nama, isi] of Object.entries(ENUM)) {
      const nilai = isi.map((v) => `'${v}'`).join(", ");
      // Lewati kalau enum sudah ada (database yang sudah dibuat lewat SQL Editor).
      await q(`do $$ begin create type ${nama} as enum (${nilai}); exception when duplicate_object then null; end $$`);
    }
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`drop type if exists ${Object.keys(ENUM).join(", ")}`);
  },
};

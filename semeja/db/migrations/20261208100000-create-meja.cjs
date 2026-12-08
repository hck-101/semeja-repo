// Dev 3 · Tabel meja, meja_segmen, meja_peserta. Setelah akun, tempat, grup; sebelum bedah-soal-diskusi (merujuk meja_segmen).

const TABEL = ["meja", "meja_segmen", "meja_peserta"];

// Kolom jam harus cocok dengan status (sama dengan hasil terapkanAksi di clock.ts)
const JAM_KONSISTEN = `case status
  when 'terjadwal'   then jam_mulai_at is null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is null
  when 'berlangsung' then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is not null
  when 'istirahat'   then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
  when 'jeda'        then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
  when 'selesai'     then selesai_at is not null and istirahat_sejak is null and segmen_aktif_id is null
  when 'dibatalkan'  then istirahat_sejak is null and segmen_aktif_id is null
end`;

const SEGMEN_KONSISTEN = `case status
  when 'menunggu' then mulai_at is null and selesai_at is null
  when 'berjalan' then mulai_at is not null and selesai_at is null
  when 'selesai'  then mulai_at is not null and selesai_at is not null and selesai_at >= mulai_at
  when 'dilewati' then mulai_at is null and selesai_at is null
end`;

// [tabel, nama, kolom yang diperiksa, syarat]
const CHECK = [
  ["meja", "meja_rencana_valid", ["mulai_rencana", "selesai_rencana"], "selesai_rencana > mulai_rencana"],
  ["meja", "meja_cohost_bukan_host", ["host_id", "cohost_id"], "cohost_id is null or cohost_id <> host_id"],
  ["meja", "meja_istirahat_tidak_negatif", ["total_istirahat_detik"], "total_istirahat_detik >= 0"],
  ["meja", "meja_selesai_setelah_mulai", ["jam_mulai_at", "selesai_at"], "selesai_at is null or jam_mulai_at is null or selesai_at >= jam_mulai_at"],
  ["meja", "meja_jam_konsisten", ["status", "jam_mulai_at", "selesai_at", "istirahat_sejak", "segmen_aktif_id"], JAM_KONSISTEN],
  ["meja_segmen", "segmen_durasi_valid", ["durasi_rencana_menit"], "durasi_rencana_menit between 5 and 240"],
  ["meja_segmen", "segmen_urutan_positif", ["urutan"], "urutan >= 1"],
  ["meja_segmen", "segmen_jeda_tidak_negatif", ["jeda_detik"], "jeda_detik >= 0"],
  ["meja_segmen", "segmen_indeks_tidak_negatif", ["indeks_tampil"], "indeks_tampil >= 0"],
  ["meja_segmen", "segmen_waktu_konsisten", ["status", "mulai_at", "selesai_at"], SEGMEN_KONSISTEN],
  [
    "meja_peserta",
    "peserta_detik_tidak_negatif",
    ["meja_detik_saat_checkin", "durasi_detik"],
    "(meja_detik_saat_checkin is null or meja_detik_saat_checkin >= 0) and (durasi_detik is null or durasi_detik >= 0)",
  ],
  ["meja_peserta", "peserta_checkin_lengkap", ["checkin_at", "meja_detik_saat_checkin"], "(checkin_at is null) = (meja_detik_saat_checkin is null)"],
  ["meja_peserta", "peserta_pulang_setelah_checkin", ["checkin_at", "pulang_at"], "pulang_at is null or (checkin_at is not null and pulang_at >= checkin_at)"],
  ["meja_peserta", "peserta_durasi_saat_pulang", ["durasi_detik", "pulang_at"], "durasi_detik is null or pulang_at is not null"],
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const { Op } = Sequelize;
    const id = { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") };
    const createdAt = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") };
    const ke = (model, onDelete, allowNull = false) => ({
      type: Sequelize.UUID,
      allowNull,
      references: { model, key: "id" },
      onDelete,
    });

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "meja",
        {
          id,
          grup_id: ke("grup", "CASCADE"),
          host_id: ke("profiles", "CASCADE"),
          cohost_id: ke("profiles", "SET NULL", true),
          tempat_id: ke("tempat", "RESTRICT"),
          mapel: { type: Sequelize.TEXT, allowNull: false },
          topik: { type: Sequelize.TEXT, allowNull: false },
          mulai_rencana: { type: Sequelize.DATE, allowNull: false },
          selesai_rencana: { type: Sequelize.DATE, allowNull: false },
          patokan_teks: { type: Sequelize.TEXT },
          patokan_foto_path: { type: Sequelize.TEXT },
          suasana: { type: Sequelize.TEXT },
          status: { type: "status_meja", allowNull: false, defaultValue: "terjadwal" },
          jam_mulai_at: { type: Sequelize.DATE },
          istirahat_sejak: { type: Sequelize.DATE },
          total_istirahat_detik: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          segmen_aktif_id: { type: Sequelize.UUID },
          selesai_at: { type: Sequelize.DATE },
          alasan_batal: { type: Sequelize.TEXT },
          catatan_host: { type: Sequelize.TEXT },
          qr_secret: { type: Sequelize.TEXT, allowNull: false }, // diisi model, tidak pernah dikirim ke klien
          created_at: createdAt,
        },
        { transaction },
      );

      await queryInterface.createTable(
        "meja_segmen",
        {
          id,
          meja_id: ke("meja", "CASCADE"),
          urutan: { type: Sequelize.INTEGER, allowNull: false },
          aktivitas: { type: "aktivitas_rundown", allowNull: false },
          catatan: { type: Sequelize.TEXT },
          durasi_rencana_menit: { type: Sequelize.INTEGER, allowNull: false },
          status: { type: "status_segmen", allowNull: false, defaultValue: "menunggu" },
          mulai_at: { type: Sequelize.DATE },
          selesai_at: { type: Sequelize.DATE },
          jeda_detik: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          topik: { type: Sequelize.TEXT },
          sumber_konten: { type: "sumber_konten" },
          indeks_tampil: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
          created_at: createdAt,
        },
        { transaction },
      );

      await queryInterface.createTable(
        "meja_peserta",
        {
          meja_id: { ...ke("meja", "CASCADE"), primaryKey: true },
          profile_id: { ...ke("profiles", "CASCADE"), primaryKey: true },
          gabung_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
          checkin_at: { type: Sequelize.DATE },
          meja_detik_saat_checkin: { type: Sequelize.INTEGER },
          pulang_at: { type: Sequelize.DATE },
          durasi_detik: { type: Sequelize.INTEGER },
          kalimat: { type: Sequelize.TEXT },
          created_at: createdAt,
        },
        { transaction },
      );

      // FK yang menunggu tabel lain: meja ↔ meja_segmen saling merujuk, study_sessions dibuat Dev 1 sebelum meja ada
      await queryInterface.addConstraint("meja", {
        type: "foreign key",
        name: "meja_segmen_aktif_id_fkey",
        fields: ["segmen_aktif_id"],
        references: { table: "meja_segmen", field: "id" },
        onDelete: "SET NULL",
        transaction,
      });
      await queryInterface.addConstraint("study_sessions", {
        type: "foreign key",
        name: "study_sessions_meja_id_fkey",
        fields: ["meja_id"],
        references: { table: "meja", field: "id" },
        onDelete: "SET NULL",
        transaction,
      });

      for (const [tabel, name, fields, syarat] of CHECK) {
        await queryInterface.addConstraint(tabel, { type: "check", name, fields, where: Sequelize.literal(syarat), transaction });
      }
      await queryInterface.addConstraint("meja_segmen", { type: "unique", name: "segmen_urutan_unik", fields: ["meja_id", "urutan"], transaction });

      const aktif = ["terjadwal", "berlangsung", "istirahat", "jeda"];
      await queryInterface.addIndex("meja", ["grup_id", { name: "mulai_rencana", order: "DESC" }], { name: "meja_grup_mulai_idx", transaction });
      await queryInterface.addIndex("meja", ["mulai_rencana"], { name: "meja_aktif_mulai_idx", where: { status: aktif }, transaction });
      await queryInterface.addIndex("meja", ["tempat_id"], { name: "meja_tempat_idx", transaction });
      await queryInterface.addIndex("meja", ["host_id"], { name: "meja_host_idx", transaction });
      await queryInterface.addIndex("meja", ["cohost_id"], { name: "meja_cohost_idx", where: { cohost_id: { [Op.ne]: null } }, transaction });
      await queryInterface.addIndex("meja_segmen", ["meja_id"], { name: "segmen_satu_berjalan_idx", unique: true, where: { status: "berjalan" }, transaction });
      await queryInterface.addIndex("meja_peserta", ["profile_id"], { name: "peserta_profile_idx", transaction });
      await queryInterface.addIndex("study_sessions", ["meja_id"], { name: "study_sessions_meja_idx", where: { meja_id: { [Op.ne]: null } }, transaction });

      for (const t of TABEL) await queryInterface.sequelize.query(`alter table ${t} enable row level security`, { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex("study_sessions", "study_sessions_meja_idx", { transaction });
      await queryInterface.removeConstraint("study_sessions", "study_sessions_meja_id_fkey", { transaction });
      await queryInterface.removeConstraint("meja", "meja_segmen_aktif_id_fkey", { transaction });
      for (const t of [...TABEL].reverse()) await queryInterface.dropTable(t, { transaction });
    });
  },
};

// Dev 3 · Aturan data (CHECK) dan index tabel Meja; CHECK berbentuk CASE ditulis SQL langsung

const CHECK = {
  meja: {
    meja_rencana_valid: "selesai_rencana > mulai_rencana",
    meja_cohost_bukan_host: "cohost_id is null or cohost_id <> host_id",
    meja_istirahat_tidak_negatif: "total_istirahat_detik >= 0",
    meja_selesai_setelah_mulai: "selesai_at is null or jam_mulai_at is null or selesai_at >= jam_mulai_at",
    // Kolom jam harus cocok dengan status (sama dengan hasil terapkanAksi di clock.ts)
    meja_jam_konsisten: `case status
      when 'terjadwal'   then jam_mulai_at is null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is null
      when 'berlangsung' then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is not null
      when 'istirahat'   then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
      when 'jeda'        then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
      when 'selesai'     then selesai_at is not null and istirahat_sejak is null and segmen_aktif_id is null
      when 'dibatalkan'  then istirahat_sejak is null and segmen_aktif_id is null
    end`,
  },
  meja_segmen: {
    segmen_durasi_valid: "durasi_rencana_menit between 5 and 240",
    segmen_urutan_positif: "urutan >= 1",
    segmen_jeda_tidak_negatif: "jeda_detik >= 0",
    segmen_indeks_tidak_negatif: "indeks_tampil >= 0",
    segmen_waktu_konsisten: `case status
      when 'menunggu' then mulai_at is null and selesai_at is null
      when 'berjalan' then mulai_at is not null and selesai_at is null
      when 'selesai'  then mulai_at is not null and selesai_at is not null and selesai_at >= mulai_at
      when 'dilewati' then mulai_at is null and selesai_at is null
    end`,
  },
  meja_peserta: {
    peserta_detik_tidak_negatif:
      "(meja_detik_saat_checkin is null or meja_detik_saat_checkin >= 0) and (durasi_detik is null or durasi_detik >= 0)",
    peserta_checkin_lengkap: "(checkin_at is null) = (meja_detik_saat_checkin is null)",
    peserta_pulang_setelah_checkin: "pulang_at is null or (checkin_at is not null and pulang_at >= checkin_at)",
    peserta_durasi_saat_pulang: "durasi_detik is null or pulang_at is not null",
  },
};

// Index halaman Grup, peta/pg_cron (partial: Meja aktif), cek Host, riwayat peserta
const INDEX = (Op) => [
  ["meja", { name: "meja_grup_mulai_idx", fields: ["grup_id", { name: "mulai_rencana", order: "DESC" }] }],
  ["meja", { name: "meja_aktif_mulai_idx", fields: ["mulai_rencana"], where: { status: ["terjadwal", "berlangsung", "istirahat", "jeda"] } }],
  ["meja", { name: "meja_tempat_idx", fields: ["tempat_id"] }],
  ["meja", { name: "meja_host_idx", fields: ["host_id"] }],
  ["meja", { name: "meja_cohost_idx", fields: ["cohost_id"], where: { cohost_id: { [Op.ne]: null } } }],
  ["meja_segmen", { name: "segmen_satu_berjalan_idx", fields: ["meja_id"], unique: true, where: { status: "berjalan" } }],
  ["meja_peserta", { name: "peserta_profile_idx", fields: ["profile_id"] }],
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [tabel, aturan] of Object.entries(CHECK)) {
        for (const [nama, syarat] of Object.entries(aturan)) {
          await queryInterface.sequelize.query(`alter table "${tabel}" add constraint "${nama}" check (${syarat})`, { transaction });
        }
      }
      // Urutan segmen tidak boleh kembar dalam satu Meja
      await queryInterface.addConstraint("meja_segmen", { type: "unique", name: "segmen_urutan_unik", fields: ["meja_id", "urutan"], transaction });
      for (const [tabel, opsi] of INDEX(Sequelize.Op)) await queryInterface.addIndex(tabel, { ...opsi, transaction });
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const [tabel, opsi] of INDEX(Sequelize.Op)) await queryInterface.removeIndex(tabel, opsi.name, { transaction });
      await queryInterface.removeConstraint("meja_segmen", "segmen_urutan_unik", { transaction });
      for (const [tabel, aturan] of Object.entries(CHECK)) {
        for (const nama of Object.keys(aturan)) await queryInterface.removeConstraint(tabel, nama, { transaction });
      }
    });
  },
};

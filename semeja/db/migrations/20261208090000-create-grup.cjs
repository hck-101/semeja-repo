// Dev 2 · Tabel Grup: grup, grup_anggota, grup_permintaan, grup_pembekuan (ERD, ADR-0012, ADR-0014).
// Urutan: WAJIB berjalan setelah migrasi akun Dev 1 (tabel profiles) karena semua FK pengguna merujuk ke sana.
// Enum (visibilitas_grup, peran_grup, status_permintaan) memakai yang sudah dibuat di migrasi fondasi,
// ditulis sebagai nama tipe (bukan DataTypes.ENUM) supaya tidak membuat enum baru (db/README.md).

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const id = { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") };
      const createdAt = { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") };
      // FK ke profiles; onDelete ditentukan per kolom.
      const keProfil = (onDelete) => ({
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: "profiles", key: "id" },
        onDelete,
      });
      // Tabel anak ikut terhapus jika Grup dihapus.
      const keGrup = { type: Sequelize.UUID, allowNull: false, references: { model: "grup", key: "id" }, onDelete: "CASCADE" };

      // owner_id RESTRICT: profil Owner tidak bisa dihapus selama masih punya Grup,
      // supaya Grup beserta anggota & Rak tidak ikut hilang diam-diam.
      // invite_code dibuat oleh API saat Grup dibuat (tanpa default di database).
      // Owner juga harus dimasukkan ke grup_anggota (peran 'owner') oleh API dalam transaksi yang sama.
      await queryInterface.createTable(
        "grup",
        {
          id,
          owner_id: keProfil("RESTRICT"),
          nama: { type: Sequelize.TEXT, allowNull: false },
          deskripsi: { type: Sequelize.TEXT },
          foto_path: { type: Sequelize.TEXT },
          visibilitas: { type: "visibilitas_grup", allowNull: false },
          invite_code: { type: Sequelize.TEXT, allowNull: false, unique: true },
          created_at: createdAt,
        },
        { transaction },
      );

      // PK gabungan (grup_id, profile_id): satu orang hanya sekali jadi anggota di satu Grup.
      // Cascade: anggota ikut terhapus jika Grup atau profilnya dihapus.
      await queryInterface.createTable(
        "grup_anggota",
        {
          grup_id: { ...keGrup, primaryKey: true },
          profile_id: { ...keProfil("CASCADE"), primaryKey: true },
          peran: { type: "peran_grup", allowNull: false },
          boleh_buka_meja: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
          joined_at: createdAt,
          created_at: createdAt,
        },
        { transaction },
      );
      // PK diawali grup_id, jadi pencarian "Grup yang saya ikuti" (per profile_id) butuh index sendiri.
      await queryInterface.addIndex("grup_anggota", ["profile_id"], { name: "grup_anggota_profile_idx", transaction });

      await queryInterface.createTable(
        "grup_permintaan",
        {
          id,
          grup_id: keGrup,
          profile_id: keProfil("CASCADE"),
          pesan: { type: Sequelize.TEXT, allowNull: false },
          status: { type: "status_permintaan", allowNull: false, defaultValue: "pending" },
          decided_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );
      // Hanya satu permintaan pending per orang per Grup (dasar error REQUEST_ALREADY_PENDING).
      // Parsial supaya permintaan lama yang sudah ditolak tidak menghalangi permintaan baru.
      // Nama index dipakai API (on conflict ... where status = 'pending'), jangan diganti.
      await queryInterface.addIndex("grup_permintaan", ["grup_id", "profile_id"], {
        name: "grup_permintaan_pending_uniq",
        unique: true,
        where: { status: "pending" },
        transaction,
      });

      // laporan_id sengaja TANPA FK: tabel laporan milik Dev 5 belum ada.
      // FK ditambahkan di migrasi terpisah setelah migrasi laporan masuk.
      // dibuat_oleh RESTRICT: riwayat siapa yang membekukan tidak boleh hilang diam-diam.
      await queryInterface.createTable(
        "grup_pembekuan",
        {
          id,
          grup_id: keGrup,
          profile_id: keProfil("CASCADE"),
          sampai: { type: Sequelize.DATE, allowNull: false },
          laporan_id: { type: Sequelize.UUID },
          dibuat_oleh: keProfil("RESTRICT"),
          dibatalkan_at: { type: Sequelize.DATE },
          created_at: createdAt,
        },
        { transaction },
      );
      // Dipakai subquery max(sampai) per (grup, pengguna) di src/lib/izin-grup.ts pada setiap cek izin Meja.
      await queryInterface.addIndex("grup_pembekuan", ["grup_id", "profile_id"], {
        name: "grup_pembekuan_grup_profile_idx",
        transaction,
      });

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      for (const tabel of ["grup", "grup_anggota", "grup_permintaan", "grup_pembekuan"]) {
        await queryInterface.sequelize.query(`alter table ${tabel} enable row level security`, { transaction });
      }
    });
  },

  async down(queryInterface) {
    // Urutan terbalik: tabel anak dulu, baru grup.
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const tabel of ["grup_pembekuan", "grup_permintaan", "grup_anggota", "grup"]) {
        await queryInterface.dropTable(tabel, { transaction });
      }
    });
  },
};

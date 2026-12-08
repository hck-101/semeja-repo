// Dev 2 · Tabel Grup: grup, grup_anggota, grup_permintaan, grup_pembekuan (ERD, ADR-0012, ADR-0014).
// Urutan: WAJIB berjalan setelah migrasi akun Dev 1 (tabel profiles) karena semua FK pengguna merujuk ke sana.
// Enum (visibilitas_grup, peran_grup, status_permintaan) memakai yang sudah dibuat di migrasi fondasi.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql) => queryInterface.sequelize.query(sql, { transaction });

      // owner_id restrict: profil Owner tidak bisa dihapus selama masih punya Grup,
      // supaya Grup beserta anggota & Rak tidak ikut hilang diam-diam.
      // invite_code dibuat oleh API saat Grup dibuat (tanpa default di database).
      // Owner juga harus dimasukkan ke grup_anggota (peran 'owner') oleh API dalam transaksi yang sama.
      await q(`
        create table grup (
          id uuid primary key default gen_random_uuid(),
          owner_id uuid not null references profiles (id) on delete restrict,
          nama text not null,
          deskripsi text,
          foto_path text,
          visibilitas visibilitas_grup not null,
          invite_code text not null unique,
          created_at timestamptz not null default now()
        )
      `);

      // Cascade: anggota ikut terhapus jika Grup atau profilnya dihapus.
      await q(`
        create table grup_anggota (
          grup_id uuid not null references grup (id) on delete cascade,
          profile_id uuid not null references profiles (id) on delete cascade,
          peran peran_grup not null,
          boleh_buka_meja boolean not null default false,
          joined_at timestamptz not null default now(),
          created_at timestamptz not null default now(),
          primary key (grup_id, profile_id)
        )
      `);
      // PK diawali grup_id, jadi pencarian "Grup yang saya ikuti" (per profile_id) butuh index sendiri.
      await q("create index grup_anggota_profile_idx on grup_anggota (profile_id)");

      await q(`
        create table grup_permintaan (
          id uuid primary key default gen_random_uuid(),
          grup_id uuid not null references grup (id) on delete cascade,
          profile_id uuid not null references profiles (id) on delete cascade,
          pesan text not null,
          status status_permintaan not null default 'pending',
          decided_at timestamptz,
          created_at timestamptz not null default now()
        )
      `);
      // Hanya satu permintaan pending per orang per Grup (dasar error REQUEST_ALREADY_PENDING).
      // Parsial supaya permintaan lama yang sudah ditolak tidak menghalangi permintaan baru.
      await q(`
        create unique index grup_permintaan_pending_uniq
          on grup_permintaan (grup_id, profile_id)
          where status = 'pending'
      `);

      // laporan_id sengaja TANPA FK: tabel laporan milik Dev 5 belum ada.
      // FK ditambahkan di migrasi terpisah setelah migrasi laporan masuk.
      // dibuat_oleh restrict: riwayat siapa yang membekukan tidak boleh hilang diam-diam.
      await q(`
        create table grup_pembekuan (
          id uuid primary key default gen_random_uuid(),
          grup_id uuid not null references grup (id) on delete cascade,
          profile_id uuid not null references profiles (id) on delete cascade,
          sampai timestamptz not null,
          laporan_id uuid,
          dibuat_oleh uuid not null references profiles (id) on delete restrict,
          dibatalkan_at timestamptz,
          created_at timestamptz not null default now()
        )
      `);
      // Dipakai subquery max(sampai) per (grup, pengguna) di src/lib/izin-grup.ts pada setiap cek izin Meja.
      await q("create index grup_pembekuan_grup_profile_idx on grup_pembekuan (grup_id, profile_id)");

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      for (const tabel of ["grup", "grup_anggota", "grup_permintaan", "grup_pembekuan"]) {
        await q(`alter table ${tabel} enable row level security`);
      }
    });
  },

  async down(queryInterface) {
    // Urutan terbalik: tabel anak dulu, baru grup.
    await queryInterface.sequelize.query(
      "drop table if exists grup_pembekuan, grup_permintaan, grup_anggota, grup",
    );
  },
};

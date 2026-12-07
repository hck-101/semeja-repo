// Dev 4 · Tabel tempat: cache hasil Geoapify (ADR-0011). Harus jalan sebelum migrasi meja karena meja.tempat_id merujuk tabel ini.
// Kolom geografi ditulis SQL mentah karena PostGIS dipasang di schema "extensions" (lihat migrasi fondasi).

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const q = (sql) => queryInterface.sequelize.query(sql, { transaction });

      await q(`
        create table tempat (
          id uuid primary key default gen_random_uuid(),
          external_place_id text not null unique,
          nama text not null,
          alamat text not null,
          lokasi extensions.geography(Point, 4326) not null,
          tipe_utama text,
          is_publik boolean not null default false,
          kecamatan text not null,
          kecamatan_pusat extensions.geography(Point, 4326) not null,
          created_at timestamptz not null default now()
        )
      `);

      // Peta mencari tempat di dalam batas layar; resolve mencari pusat kecamatan yang sudah tersimpan.
      await q("create index tempat_lokasi_gist on tempat using gist (lokasi)");
      await q("create index tempat_kecamatan_idx on tempat (lower(kecamatan))");

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await q("alter table tempat enable row level security");
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("drop table if exists tempat");
  },
};

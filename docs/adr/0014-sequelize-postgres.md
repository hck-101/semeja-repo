# ADR-0014 · Sequelize + PostgreSQL untuk akses data

- **Status:** Diterima
- **Tanggal:** 2026-12-07
- **Menggantikan:** [ADR-0009](0009-rls-dan-api-routes.md) · **Mengubah:** [ADR-0002](0002-supabase-backend.md)

## Konteks

Tim memutuskan stack Next.js, TypeScript, Supabase Realtime, Sequelize, dan PostgreSQL. Sebelumnya data dibaca langsung dengan `supabase-js` dan dilindungi RLS (ADR-0009).

## Keputusan

- **PostgreSQL tetap di-hosting Supabase** (+ PostGIS, `pg_cron`). Semua data aplikasi dibaca dan ditulis lewat **Sequelize** di API route Next.js (`src/lib/db.ts`, model di `src/models/`).
- Koneksi aplikasi memakai **Transaction pooler** Supabase (`DATABASE_URL`, port 6543) dengan pool kecil (maks. 3) karena Vercel serverless. Migrasi memakai **Session pooler** (`DATABASE_URL_MIGRATE`, port 5432) lewat `sequelize-cli` (`db/migrations/*.cjs`).
- **Supabase tetap dipakai untuk:** Auth (login, verifikasi token di `requireAuthId`), Storage (signed URL untuk file Rak dan foto patokan), dan Realtime **Broadcast** (event dikirim server dengan `supabaseAdmin` setelah transaksi Sequelize berhasil).
- Klien **tidak membaca tabel langsung**. `supabase-js` di browser hanya untuk login, upload ke signed URL, dan mendengarkan Realtime.
- Sequelize terhubung sebagai user database penuh dan **melewati RLS**. Karena itu:
  - setiap API route wajib mengecek izin sendiri (anggota, Owner, Host/co-host, dibekukan, alamat privat, konten rahasia);
  - setiap tabel **menyalakan RLS tanpa policy** (`alter table ... enable row level security`) supaya tabel tidak bisa dibaca lewat REST API Supabase memakai anon key.
- Fitur khusus Postgres (enum, PostGIS, `pg_cron`, view leaderboard, fungsi `tutup_meja_otomatis`) ditulis sebagai SQL mentah di migrasi.
- Next.js menjalankan `sequelize`, `pg`, `pg-hstore` sebagai `serverExternalPackages`; instance Sequelize memakai `dialectModule: pg`.

## Alternatif yang dipertimbangkan

- `supabase-js` + RLS tanpa ORM (ADR-0009): lebih aman secara default, tapi tim memilih Sequelize.
- Postgres di luar Supabase dengan auth sendiri: ditolak karena login, storage, dan realtime harus dibangun ulang.
- Prisma/Drizzle: tidak dipilih karena tim memakai Sequelize.

## Konsekuensi

- Risiko utama: satu route yang lupa cek izin bisa membocorkan data. Mitigasi: helper izin bersama per fitur (misal `requireAnggota`, `requireOwner`, `requireHost`, `cekTidakDibekukan`), dan review PR wajib memeriksa cek izin.
- Folder `supabase/migrations` diganti `db/migrations`; migrasi fondasi (extension + enum) sudah dipindah.
- Dependensi baru: `sequelize`, `pg`, `pg-hstore`, `dotenv`, `sequelize-cli` (dev), `@types/pg` (dev).
- `pg_cron` tetap berjalan di database Supabase; fungsinya dibuat lewat migrasi.

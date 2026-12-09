# ADR-0002 · Supabase sebagai backend

- **Status:** Diterima, diubah oleh [ADR-0014](0014-sequelize-postgres.md): akses database lewat Sequelize
- **Tanggal:** 2026-12-06

## Konteks

Data Semeja relasional (profil, Grup, anggota, Meja, peserta) dan butuh auth, penyimpanan file, serta sinkron realtime.

## Keputusan

Supabase Postgres (+ PostGIS), Supabase Auth, Supabase Storage, dan Supabase Realtime menggantikan socket.io.

## Alternatif yang dipertimbangkan

- MongoDB: kurang cocok untuk relasi dan query leaderboard.
- Express + socket.io: butuh server yang terus menyala.

## Konsekuensi

- RLS wajib di semua tabel.
- Project paket gratis bisa berhenti sementara setelah 7 hari tanpa aktivitas, jadi buka project sebelum demo.
- Batas gratis 500 MB database dan 1 GB file cukup untuk demo.

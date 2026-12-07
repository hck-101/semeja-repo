-- Fondasi (Dev 5): extension + enum bersama. Tabel tiap fitur dibuat pemiliknya di file migrasi sendiri.
-- Nama file migrasi: <YYYYMMDDHHMMSS>_<fitur>.sql, misal 20261206010000_akun.sql

create extension if not exists postgis with schema extensions;
create extension if not exists pg_cron;

-- Harus sama persis dengan src/contracts/enums.ts dan docs/erd.md.
create type status_akun as enum ('aktif', 'dibekukan');
create type sumber_sesi as enum ('solo', 'meja');
create type mode_timer as enum ('pomodoro', 'kustom');
create type visibilitas_grup as enum ('publik', 'privat');
create type peran_grup as enum ('owner', 'anggota');
create type status_permintaan as enum ('pending', 'diterima', 'ditolak');
create type jenis_rak as enum ('link', 'file');
create type status_meja as enum ('terjadwal', 'berlangsung', 'istirahat', 'jeda', 'selesai', 'dibatalkan');
create type status_segmen as enum ('menunggu', 'berjalan', 'selesai', 'dilewati');
create type aktivitas_rundown as enum (
  'belajar_mandiri', 'flashcard', 'quiz', 'challenge', 'bedah_soal',
  'presentasi', 'diskusi', 'debat', 'istirahat'
);
create type target_laporan as enum ('user', 'grup', 'meja', 'rak_item');
create type status_laporan as enum ('baru', 'ditinjau', 'selesai');

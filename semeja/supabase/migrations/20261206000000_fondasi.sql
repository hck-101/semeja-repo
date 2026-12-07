-- Fondasi: extension dan enum. Tabel fitur dibuat di file sendiri.
-- Format nama file: <tanggal-jam>_<fitur>.sql, contoh 20261206010000_akun.sql

create extension if not exists postgis with schema extensions;
create extension if not exists pg_cron;

-- Isinya harus sama dengan src/contracts/enums.ts.
create type sumber_sesi as enum ('solo', 'meja');
create type mode_timer as enum ('pomodoro', 'kustom');
create type visibilitas_grup as enum ('publik', 'privat');
create type peran_grup as enum ('owner', 'anggota');
create type status_permintaan as enum ('pending', 'diterima', 'ditolak');
create type jenis_rak as enum ('link', 'file');
create type status_meja as enum ('terjadwal', 'berlangsung', 'istirahat', 'jeda', 'selesai', 'dibatalkan');
create type status_segmen as enum ('menunggu', 'berjalan', 'selesai', 'dilewati');
create type aktivitas_rundown as enum (
  'belajar_mandiri', 'istirahat', 'flashcard', 'quiz', 'presentasi', 'bedah_soal', 'diskusi'
);
create type sumber_konten as enum ('manual', 'ai');
create type target_laporan as enum ('user', 'meja', 'rak_item');
create type status_laporan as enum ('baru', 'ditinjau', 'selesai');
create type tindakan_laporan as enum ('abaikan', 'hapus_konten', 'bekukan');

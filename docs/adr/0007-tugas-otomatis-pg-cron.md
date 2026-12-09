# ADR-0007 · Tugas otomatis dengan pg_cron

- **Status:** Diterima
- **Tanggal:** 2026-12-06

## Konteks

Meja harus selesai otomatis jika Host lupa (60 menit setelah jam selesai rencana) dan batal jika 30 menit tanpa check-in, walau tidak ada yang membuka aplikasi.

## Keputusan

Fungsi SQL `tutup_meja_otomatis()` dijalankan `pg_cron` di Supabase setiap menit.

## Alternatif yang dipertimbangkan

Cron Vercel, atau menghitung status saat dibaca saja. Ditolak agar jadwal tetap per menit dan dekat dengan data.

## Konsekuensi

Notifikasi "Meja batal" dibuat oleh fungsi SQL yang sama.

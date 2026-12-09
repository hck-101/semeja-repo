# ADR-0008 · Leaderboard hanya dari waktu Meja

- **Status:** Diterima
- **Tanggal:** 2026-12-06

## Konteks

Timer solo bisa dibiarkan berjalan; leaderboard harus mendorong orang datang ke Meja.

## Keputusan

View `leaderboard_grup` menjumlahkan `meja_peserta.durasi_detik` dari Meja berstatus `selesai`, per Grup dan per minggu.

## Konsekuensi

Waktu solo hanya muncul di statistik Profil.

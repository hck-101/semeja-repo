# ADR-0004 · Jam Meja dikendalikan Host, disimpan sebagai timestamp

- **Status:** Diterima, diperluas oleh [ADR-0010](0010-rundown-segmen.md)
- **Tanggal:** 2026-12-06

## Konteks

Semua peserta mulai dan istirahat bersama; timer per orang membingungkan.

## Keputusan

Host/co-host menekan Mulai, Istirahat, Lanjut, Selesai. Database menyimpan `jam_mulai_at`, `istirahat_sejak`, `total_istirahat_detik`, dan `selesai_at`. Klien menghitung detik sendiri; perubahan status disiarkan lewat Supabase Realtime.

## Alternatif yang dipertimbangkan

Timer per peserta, atau server mengirim detik setiap saat. Ditolak karena rumit dan boros.

## Konsekuensi

- Waktu peserta dihitung dari rumus yang sama sejak check-in sampai pulang/selesai (lihat [ERD](../erd.md#rumus--view)).
- Timer tetap benar setelah refresh atau HP mati sebentar.

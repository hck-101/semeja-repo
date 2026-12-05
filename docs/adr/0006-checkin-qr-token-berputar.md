# ADR-0006 · Check-in QR bertoken berputar

- **Status:** Diterima
- **Tanggal:** 2026-12-06

## Konteks

Check-in adalah bukti kehadiran dan dasar metrik utama. QR statis bisa difoto dan dibagikan.

## Keputusan

Token = HMAC(`qr_secret`, `meja_id` + jendela 60 detik). Server menerima token jendela ini dan jendela sebelumnya.

## Alternatif yang dipertimbangkan

Cek GPS peserta. Ditunda karena akurasi GPS di dalam gedung buruk dan menambah izin.

## Konsekuensi

HP Host harus menampilkan QR yang diperbarui tiap 60 detik.

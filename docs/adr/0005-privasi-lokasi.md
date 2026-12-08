# ADR-0005 · Privasi lokasi

- **Status:** Diterima, diubah oleh [ADR-0014](0014-sequelize-postgres.md): penyaringan dilakukan di API route karena Sequelize melewati RLS
- **Tanggal:** 2026-12-06

## Konteks

Lokasi Meja di Grup privat bisa berupa rumah/kos.

## Keputusan

- Non-anggota hanya menerima `kecamatan` dan `kecamatan_pusat`.
- Lingkaran di peta digambar dari pusat kecamatan, bukan lokasi asli.
- Beberapa Meja privat di satu kecamatan digabung menjadi satu lingkaran.
- Penyaringan dilakukan di server/RLS, bukan hanya disembunyikan di UI.

## Alternatif yang dipertimbangkan

Menggeser titik secara acak. Ditolak karena lokasi asli tetap bisa ditebak dari beberapa Meja.

## Konsekuensi

Endpoint peta dan detail Meja punya dua bentuk respons: untuk anggota dan non-anggota.

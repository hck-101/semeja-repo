# ADR-0003 · Google Maps + Google Places

- **Status:** Digantikan oleh [ADR-0011](0011-geoapify-leaflet.md)
- **Tanggal:** 2026-12-06

## Konteks

Pencarian tempat harus seperti Gojek, dan data kafe di Indonesia harus lengkap.

## Keputusan

Places Autocomplete + Place Details lewat proxy server; peta Google Maps JavaScript API dengan marker clustering.

## Alternatif yang dipertimbangkan

OpenStreetMap + Nominatim. Ditolak karena server publik Nominatim melarang autocomplete dan data kafe lokal kurang lengkap.

## Konsekuensi

- Butuh akun billing Google Cloud; pasang batas kuota harian.
- API key Places hanya di server; key peta dibatasi per domain.
- Hasil Place Details disimpan di tabel `tempat` supaya tidak dipanggil berulang.

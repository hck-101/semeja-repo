# ADR-0011 · Geoapify untuk tempat dan Leaflet untuk peta

- **Status:** Diterima, diubah oleh [ADR-0014](0014-sequelize-postgres.md): cache `tempat` dibaca dan ditulis lewat Sequelize, bukan service role key
- **Tanggal:** 2026-12-07
- **Menggantikan:** [ADR-0003](0003-google-maps-places.md)

## Konteks

Semeja perlu pencarian nama/alamat tempat di Indonesia, detail tempat untuk validasi Grup publik, koordinat pusat kecamatan untuk menjaga privasi lokasi Grup privat, serta peta interaktif dengan clustering. Integrasi lama bergantung pada layanan peta dan Places berbayar terpisah.

## Keputusan

- Gunakan Geoapify Address Autocomplete untuk pencarian, Place Details untuk menyelesaikan tempat terpilih, dan Geocoding untuk mencari pusat kecamatan.
- Proxy API Geoapify melalui route server. Kunci disimpan di `GEOAPIFY_API_KEY` dan tidak dikirim ke browser.
- Simpan hasil resolve di `tempat` dengan `external_place_id` unik. Cache diperiksa sebelum meminta detail provider.
- Hitung `is_publik` di server dari daftar putih kategori Geoapify di kontrak tempat. Untuk Grup publik, tempat di luar daftar ditolak.
- Gunakan Leaflet untuk peta web dan clustering marker. Tile OpenStreetMap/Carto harus menampilkan atribusi sesuai ketentuan penyedia tile dan datanya.
- Gunakan `SUPABASE_SERVICE_ROLE_KEY` hanya di route server untuk operasi cache tempat. Route tetap mengautentikasi pengguna.

## Alternatif yang dipertimbangkan

- Google Maps + Places: tidak dipilih untuk MVP karena kebutuhan billing dan pengelolaan kuota terpisah.
- Nominatim publik langsung: tidak dipilih untuk autocomplete produk karena kebijakan layanan publik membatasi pola penggunaan dan skalanya.
- Google Maps JavaScript API: diganti Leaflet agar aplikasi dapat memakai tile terbuka dengan kontrol atribusi yang jelas.

## Konsekuensi

- Paket gratis Geoapify mencakup 3.000 kredit per hari menurut dokumentasi saat keputusan ini dibuat; autocomplete/geocoding menghabiskan 1 kredit per request, begitu pula Place Details standar. Pemakaian tetap harus dipantau dan request autocomplete ditunda saat pengguna mengetik.
- Session token opsional di kontrak klien hanya untuk kompatibilitas; ia tidak mengelompokkan billing Geoapify.
- Kategori dan cakupan tempat mengikuti data OpenStreetMap/Geoapify dan dapat berbeda dari data komersial lain.
- Leaflet memerlukan tile provider yang sesuai untuk produksi, atribusi yang terlihat, dan komponen clustering saat peta diimplementasikan.
- Perubahan skema database yang diperlukan: `tempat.google_place_id` menjadi `tempat.external_place_id`; tabel tetap menyimpan `lokasi`, `tipe_utama`, `is_publik`, `kecamatan`, dan `kecamatan_pusat`.

## Referensi

- [Geoapify Address Autocomplete](https://apidocs.geoapify.com/docs/geocoding/address-autocomplete/)
- [Geoapify Place Details](https://apidocs.geoapify.com/docs/place-details/)
- [Geoapify Geocoding](https://apidocs.geoapify.com/docs/geocoding/)
- [Leaflet](https://leafletjs.com/)

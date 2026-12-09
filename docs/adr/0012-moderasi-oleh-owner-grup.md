# ADR-0012 · Laporan ditangani Owner Grup, tanpa admin platform

- **Status:** Diterima
- **Tanggal:** 2026-12-07

## Konteks

Rencana awal memakai admin Semeja untuk meninjau laporan dan membekukan akun secara global. Tim tidak ingin mengelola admin platform di MVP, dan setiap Meja selalu berada di dalam Grup yang punya Owner.

## Keputusan

- Tidak ada peran admin. Kolom `profiles.is_admin`, status akun global, dan endpoint `/api/admin/*` dihapus.
- Laporan selalu terikat ke satu Grup (`laporan.grup_id`). Target: anggota Grup, Meja Grup itu, atau item Rak Grup itu.
- Owner Grup menangani laporan: **abaikan**, **hapus konten** (hapus item Rak atau batalkan Meja), atau **bekukan** pengguna yang bertanggung jawab selama 3 hari.
- Pembekuan berlaku per Grup (`grup_pembekuan`): pengguna tetap anggota dan bisa melihat Grup serta Rak, tapi tidak bisa Gabung Meja, check-in, atau membuka Meja di Grup itu (`FROZEN_IN_GROUP`), dan dikeluarkan dari Meja Grup itu yang masih terjadwal. Pembekuan aktif selama `sampai > now()` dan belum dibatalkan; Owner bisa membatalkannya lebih awal.
- Owner tidak bisa dilaporkan (`CANNOT_REPORT_OWNER`). Tidak ada pihak yang menangani laporan terhadap Owner atau Grup.
- Blokir antar pengguna tetap ada dan tidak berubah.

## Alternatif yang dipertimbangkan

- Admin platform dengan panel laporan: ditolak untuk MVP karena butuh tim yang memantau.
- Laporan terhadap Owner/Grup diteruskan ke tim Semeja tanpa panel: ditolak oleh tim untuk MVP.

## Konsekuensi

- Owner Grup yang bermasalah, atau Grup yang dibuat untuk tujuan buruk, tidak bisa ditindak. Mitigasi MVP: anggota memblokir dan keluar dari Grup. Karena Semeja mempertemukan orang asing secara fisik, jalur laporan ke tim Semeja sebaiknya ditinjau ulang sebelum rilis publik.
- Identitas pelapor hanya terlihat oleh Owner.
- Penanganan laporan dan pembekuan dikerjakan Dev 2 (fitur Owner Grup); form Laporkan dan blokir dikerjakan Dev 5.

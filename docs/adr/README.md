# Architecture Decision Records

Satu file per keputusan. Keputusan baru = file baru dengan nomor berikutnya. Jika keputusan lama diganti, ubah statusnya menjadi "Digantikan oleh ADR-xxxx" tanpa menghapus isinya.

| ADR | Keputusan | Status |
| --- | --- | --- |
| [0001](0001-nextjs-typescript-vercel.md) | Next.js + TypeScript, deploy di Vercel | Diterima |
| [0002](0002-supabase-backend.md) | Supabase untuk database, auth, storage, dan realtime | Diterima, diubah ADR-0014 |
| [0003](0003-google-maps-places.md) | Integrasi peta dan pencarian tempat lama | Digantikan oleh ADR-0011 |
| [0004](0004-jam-meja-dikendalikan-host.md) | Jam Meja dikendalikan Host dan disimpan sebagai timestamp | Diterima, diperluas ADR-0010 |
| [0005](0005-privasi-lokasi.md) | Privasi lokasi: lingkaran pusat kecamatan + penyaringan di server | Diterima, diubah ADR-0014 |
| [0006](0006-checkin-qr-token-berputar.md) | Check-in dengan QR bertoken yang berganti tiap 60 detik | Diterima |
| [0007](0007-tugas-otomatis-pg-cron.md) | Tugas otomatis Meja dengan pg_cron | Diterima |
| [0008](0008-leaderboard-dari-waktu-meja.md) | Leaderboard Grup hanya dari waktu Meja | Diterima |
| [0009](0009-rls-dan-api-routes.md) | Baca langsung via RLS, aksi bisnis lewat API | Digantikan ADR-0014 |
| [0010](0010-rundown-segmen.md) | Rundown dijalankan per segmen oleh Host | Diterima |
| [0011](0011-geoapify-leaflet.md) | Geoapify untuk tempat dan Leaflet untuk peta | Diterima, diubah ADR-0014 |
| [0012](0012-moderasi-oleh-owner-grup.md) | Laporan ditangani Owner Grup, tanpa admin platform | Diterima |
| [0013](0013-challenge-flashcard-quiz.md) | Challenge: Flashcard final, Quiz bisa diedit dan dikerjakan di HP | Digantikan ADR-0015 |
| [0014](0014-sequelize-postgres.md) | Sequelize + PostgreSQL (Supabase) untuk akses data; Supabase untuk Auth, Storage, Realtime | Diterima |
| [0015](0015-konten-challenge.md) | Konten lima Challenge: manual atau draf AI, bisa diedit sampai Meja mulai | Diterima |

## Template

```markdown
# ADR-XXXX · Judul keputusan

- **Status:** Usulan | Diterima | Digantikan oleh ADR-YYYY
- **Tanggal:** YYYY-MM-DD

## Konteks
## Keputusan
## Alternatif yang dipertimbangkan
## Konsekuensi
```

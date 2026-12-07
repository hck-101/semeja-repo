# ADR-0009 · Baca langsung via RLS, aksi bisnis lewat API

- **Status:** Digantikan oleh [ADR-0014](0014-sequelize-postgres.md)
- **Tanggal:** 2026-12-06

## Konteks

Mempercepat pengerjaan tanpa mengorbankan aturan bisnis.

## Keputusan

- Daftar dan data pribadi yang aman dibaca langsung dengan `supabase-js` + RLS.
- Aksi dengan aturan (daftar 18+, buka Meja, check-in, jam Meja, upload, moderasi) wajib lewat `/api` dengan service role di server.

## Konsekuensi

Service role key hanya ada di environment server Vercel, tidak pernah dikirim ke klien.

# ADR-0001 · Next.js + TypeScript di Vercel

- **Status:** Diterima
- **Tanggal:** 2026-12-06

## Konteks

5 developer, 1 minggu; tim sudah menguasai React, Next.js, dan TypeScript.

## Keputusan

Satu repo Next.js (App Router) untuk halaman dan API Route Handlers, deploy di Vercel.

## Alternatif yang dipertimbangkan

React (Vite) + Express terpisah. Ditolak karena dua deploy dan dua repo menambah pekerjaan.

## Konsekuensi

Fungsi server Vercel tidak cocok menahan koneksi WebSocket, jadi realtime diserahkan ke Supabase ([ADR-0002](0002-supabase-backend.md)).

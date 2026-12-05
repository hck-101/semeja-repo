# Dokumentasi Semeja

| Dokumen | Isi |
| --- | --- |
| [Spesifikasi MVP](spesifikasi-mvp.md) | Aturan produk detail: istilah, registrasi, belajar solo, Grup, Meja, peta, keamanan, prioritas |
| [PRD](prd.md) | Tujuan, persona, user stories & kriteria penerimaan, ruang lingkup, metrik, risiko |
| [User Flow](user-flow.md) | Diagram alur utama dan alur per peran |
| [API](api.md) | Konvensi dan daftar endpoint |
| [API Contract](api-contract.md) | Bentuk data persis, contoh JSON, kode error, event realtime; sumbernya `src/contracts/` |
| [ERD](erd.md) | Diagram relasi tabel, kolom, enum, rumus waktu Meja |
| [ADR](adr/README.md) | Catatan keputusan arsitektur (satu file per keputusan) |
| [Pembagian Tugas](pembagian-tugas.md) | Pemegang fitur, jadwal 7 hari, checklist per fitur |

Alur aplikasi visual beserta mockup kasar ada di Whiteboard: [Semeja — Alur Aplikasi MVP](https://claude.ai/artifact/3DZahqwXqCjnkb8Cs8a96F).

## Aturan menulis dokumen

- Perubahan dokumen lewat Pull Request, sama seperti kode.
- Keputusan arsitektur baru = file ADR baru dengan nomor berikutnya. ADR lama tidak diedit; tandai sebagai "Digantikan oleh ADR-xxxx".
- Diagram ditulis dengan Mermaid supaya dirender langsung oleh GitHub.

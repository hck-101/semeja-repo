# ADR-0010 · Rundown dijalankan per segmen oleh Host

- **Status:** Diterima
- **Tanggal:** 2026-12-06
- **Memperluas:** [ADR-0004](0004-jam-meja-dikendalikan-host.md)

## Konteks

Rundown awalnya hanya daftar statis (*jam · aktivitas · catatan*). Host dan peserta ingin tahu aktivitas apa yang sedang berjalan, dan Review Meja perlu menampilkan rencana vs realita per aktivitas.

## Keputusan

- Rundown = urutan **segmen** (`meja_segmen`): aktivitas, durasi rencana, catatan. Host mengisi tanggal + jam mulai; jam mulai tiap segmen dan `selesai_rencana` Meja dihitung dari durasi.
- Host/co-host menekan **Lanjut ke [segmen berikutnya]** (aksi `berikutnya`). Tidak ada pindah otomatis; segmen yang molor ditandai.
- Istirahat terencana adalah segmen beraktivitas `istirahat` (status Meja `istirahat`). Istirahat mendadak lewat tombol **Jeda** (status `jeda`). Keduanya tidak dihitung sebagai waktu belajar.
- Selama Meja berjalan, Host boleh melewati segmen yang belum dimulai dan menambah satu segmen di akhir. Mengubah urutan di luar MVP.
- Meja tanpa rundown otomatis punya satu segmen `belajar_mandiri` sepanjang durasi pilihan Host.
- Jika Host lupa menutup, `pg_cron` menyelesaikan Meja 60 menit setelah `selesai_rencana`.
- Semua transisi dihitung oleh `terapkanAksi()` di `src/contracts/clock.ts`.

## Alternatif yang dipertimbangkan

- Pindah segmen otomatis sesuai jam rencana: ditolak karena diskusi sering molor dan Host yang paling tahu kapan pindah.
- Istirahat hanya lewat tombol terpisah: ditolak karena Host harus menekan dua tombol untuk istirahat terencana.

## Konsekuensi

- Tabel `meja_rundown` diganti `meja_segmen`; tabel `meja` mendapat `segmen_aktif_id`.
- Event Realtime `jam` membawa seluruh segmen; ada event baru `segmen`.
- Review Meja mendapat grafik rencana vs realita per segmen.
- Notifikasi bunyi/getar saat segmen berganti ditunda setelah MVP.

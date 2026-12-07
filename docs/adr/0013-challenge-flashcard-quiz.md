# ADR-0013 · Challenge: Flashcard final, Quiz bisa diedit dan dikerjakan di HP

- **Status:** Digantikan oleh [ADR-0015](0015-konten-challenge.md)
- **Tanggal:** 2026-12-07
- **Memperluas:** [ADR-0010](0010-rundown-segmen.md)

## Konteks

Segmen rundown awalnya hanya label + timer. Tim ingin kegiatan **Challenge** yang lebih hidup: Flashcard, Quiz, Presentasi, Bedah soal, dan Diskusi. Debat dan label "challenge" terpisah dihapus.

## Keputusan

- `aktivitas_rundown` = `belajar_mandiri`, `istirahat`, `flashcard`, `quiz`, `presentasi`, `bedah_soal`, `diskusi`. Lima terakhir disebut Challenge.
- **Presentasi, Bedah soal, Diskusi:** hanya timer segmen, tanpa konten.
- **Flashcard:** satu set kartu per segmen (`flashcards.segmen_id`), dibuat Host/co-host secara manual atau oleh AI dari topik. Setelah disimpan, set **final**: tidak ada endpoint edit. Host hanya bisa menghapus seluruh set lalu membuat ulang, selama segmen masih `menunggu`. Peserta membuka dan membalik kartu di HP.
- **Quiz:** soal pilihan ganda (2–4 pilihan, 1 jawaban benar, pembahasan opsional) per segmen (`quiz_soal`). Dibuat manual, atau dari **draf** AI berdasarkan topik yang diketik Host lalu diedit sebelum disimpan. Soal bisa diganti selama segmen `menunggu` dan terkunci saat segmen mulai.
- Saat segmen Quiz berjalan, peserta yang sudah check-in menjawab di HP; setiap soal sekali jawab (`quiz_jawaban`), tanpa umpan balik benar/salah. Saat Host pindah segmen (atau segmen dilewati/Meja selesai), quiz ditutup dan semua peserta melihat skor tiap peserta + pembahasan.
- Skor quiz tidak masuk leaderboard Grup; leaderboard tetap dari waktu belajar (ADR-0008).
- Prioritas: Flashcard & Quiz manual P0; generate AI P1.

## Alternatif yang dipertimbangkan

- Flashcard bisa diedit: ditolak agar konten yang dipakai peserta konsisten dan fitur lebih sederhana.
- Quiz dijawab lisan tanpa dicatat: ditolak karena skor membuat Meja lebih seru dan menjadi bahan Review Meja.
- Umpan balik benar/salah langsung per soal: ditolak supaya peserta tidak saling memberi tahu jawaban sebelum quiz ditutup.

## Konsekuensi

- Tabel baru `flashcards` (per segmen), `quiz_soal`, `quiz_jawaban`; enum baru `sumber_konten`.
- `jawaban_benar` tidak boleh terkirim ke peserta sebelum quiz ditutup (RLS + bentuk respons `SoalPeserta`).
- Event Realtime baru `quiz_progres` untuk layar Host.
- Segmen Flashcard/Quiz tanpa konten tetap bisa berjalan sebagai timer; UI Host menampilkan peringatan.

# ADR-0015 · Konten lima Challenge: manual atau draf AI, bisa diedit sampai Meja mulai

- **Status:** Diterima
- **Tanggal:** 2026-12-07
- **Menggantikan:** [ADR-0013](0013-challenge-flashcard-quiz.md)

## Konteks

ADR-0013 hanya memberi konten pada Flashcard (final, tidak bisa diedit) dan Quiz. Tim memutuskan kelima Challenge punya konten, semuanya bisa dibantu AI dan bisa diedit.

## Keputusan

- Setiap segmen Challenge punya `topik` dan konten di tabel per aktivitas: `flashcards`, `quiz_soal`, `presentasi_slide`, `bedah_soal_item`, `diskusi_pemantik`.
- Konten bisa ditulis manual (P0) atau dibuat AI dari topik (P1). AI **selalu mengembalikan draf** yang bisa diedit Host sebelum disimpan; konten yang sudah disimpan tetap bisa diedit.
- **Batas edit:** konten seluruh Meja terkunci begitu Meja dimulai atau `now >= mulai_rencana`, mana yang lebih dulu (`kontenTerkunci()` di `challenge.ts`, error `CONTENT_LOCKED`).
- Satu set endpoint untuk semua aktivitas: `GET/PUT /api/segmen/:segmenId/konten` dan `POST .../konten/generate`, dengan body berbentuk union per `aktivitas`. Simpan = ganti semua item segmen dalam satu transaksi.
- **Flashcard & Quiz:** dikerjakan tiap peserta di HP masing-masing. Aturan quiz tetap: sekali jawab per soal, tanpa umpan balik, ditutup saat segmen berganti, lalu skor semua peserta dan pembahasan terbuka.
- **Presentasi:** slide judul + 1–6 poin + catatan pembicara (hanya Host). AI membuat poin dari topik.
- **Bedah soal:** tiga cara: soal + jawaban manual; soal manual + jawaban AI (`mode: "jawab"`); topik saja → AI membuat soal + jawaban (`mode: "topik"`). Jawaban tersembunyi sampai Host membukanya per soal.
- **Diskusi:** AI membuat teks pemantik dari topik; Host bisa mengedit atau menulis sendiri.
- **Presentasi, Bedah soal, Diskusi** ditampilkan tersinkron: Host menekan Next/Prev (`POST /api/segmen/:segmenId/tampilan`), posisi disimpan di `meja_segmen.indeks_tampil`, lalu disiarkan lewat Realtime (`tampilan`, `jawaban_dibuka`).
- Satu helper AI bersama di server (Dev 5) dipakai semua generate; keluarannya divalidasi dengan skema `SimpanKontenBody` sebelum dikirim sebagai draf.

## Alternatif yang dipertimbangkan

- Kunci per segmen (saat segmen mulai): ditolak; tim ingin seluruh konten Meja beku sejak Meja mulai atau jadwalnya tiba.
- Endpoint terpisah per aktivitas: ditolak karena polanya sama; satu union lebih sedikit kode.
- Peserta menggeser slide sendiri: ditolak; presentasi dan diskusi butuh semua orang melihat hal yang sama.

## Konsekuensi

- Tiga tabel baru dan kolom `topik`, `sumber_konten`, `indeks_tampil` di `meja_segmen`.
- Isi rahasia harus disaring di server: kunci & pembahasan quiz, catatan pembicara, jawaban bedah soal yang belum dibuka.
- Beban kerja Challenge dibagi: Dev 5 (helper AI, Flashcard, Quiz), Dev 1 (Presentasi + penampil tersinkron yang dipakai ulang), Dev 4 (Bedah soal, Diskusi).
- AI jadi bagian besar fitur; semua tetap bisa didemokan secara manual jika AI belum selesai.

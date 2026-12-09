# Pembagian Tugas per Fitur

## Pemegang fitur

Setiap developer memegang fitur secara utuh: halaman, API route (termasuk **cek izin**, karena Sequelize melewati RLS), model Sequelize, dan file migrasinya (ADR-0014).

| Dev | Fitur | User stories | Endpoint utama | Tabel |
| --- | --- | --- | --- | --- |
| Dev 1 | Akun & profil, timer solo, statistik, Review Meja, **Challenge Presentasi + penampil tersinkron**, liga (P2) | US-01, 02, 03, 15, 21, 27 | `/profile`, `/me`, `/users`, `/minat`, `/topics`, `/sessions`, `/stats`, `/meja/:id/review`, `/segmen/:id/tampilan` | `profiles`, `minat`, `profile_minat`, `topics`, `study_sessions`, `presentasi_slide` |
| Dev 2 | Grup, anggota & izin, Rak, materi Meja dari Rak, leaderboard, penanganan laporan oleh Owner + pembekuan | US-04, 05, 06, 16, 17, 18, 25 | `/groups/*`, `/rak/*`, `/groups/:id/reports`, `/groups/:id/pembekuan` | `grup`, `grup_anggota`, `grup_permintaan`, `rak_item`, `meja_materi`, `grup_pembekuan`, view `leaderboard_grup` |
| Dev 3 | Meja: buka, gabung, check-in QR, jam Meja realtime, pulang, batal, tutup otomatis | US-07, 09, 10, 11, 12, 13 | `/groups/:id/meja`, `/meja/*` | `meja`, `meja_segmen`, `meja_peserta`, fungsi `tutup_meja_otomatis` |
| Dev 4 | Tempat (Geoapify), peta Leaflet, daftar & filter, notifikasi, **Challenge Bedah soal & Diskusi**, rekomendasi (P2) | US-08, 19, 28, 29 | `/places/*`, `/discover/*`, `/notifications`, `/segmen/:id/bedah-soal/*` | `tempat`, `notifikasi`, `bedah_soal_item`, `diskusi_pemantik` |
| Dev 5 | Fondasi (repo, **Sequelize + migrasi**, Supabase Auth/Storage/Realtime, deploy, RLS tanpa policy), blokir & kirim laporan, **endpoint konten Challenge bersama + helper AI**, Flashcard & Quiz, data dummy, AI P2 | US-14, 20, 22, 23, 24, 26 | `/blocks`, `POST /reports`, `/segmen/:id/konten*`, `/segmen/:id/quiz/*`, `/ai/*` | `blokir`, `laporan`, `flashcards`, `quiz_soal`, `quiz_jawaban` |

**Titik temu antar-dev**

- Dev 3 memakai pemilih tempat dari Dev 4 di form Buka Meja.
- Dev 3 membuat baris `study_sessions` sumber Meja; Dev 1 menampilkannya di statistik dan Review.
- Dev 2 menyediakan cek "anggota" dan "boleh buka Meja" yang dipakai Dev 3 dan Dev 4.
- Dev 5 menyediakan koneksi Sequelize (`src/lib/db.ts`), aturan migrasi (`db/README.md`), helper auth, dan komponen tombol Blokir/Laporkan untuk semua halaman.
- Setiap dev menulis helper cek izin untuk fiturnya (misal Dev 2: `wajibAnggota`, `wajibOwner`, `wajibBolehBukaMeja`, `wajibBolehIkutMeja` di `src/lib/izin-grup.ts`; Dev 3: `requireHost`) dan memakainya di semua route; tidak ada RLS yang menangkap kelupaan.
- Dev 2 menyediakan cek pembekuan di server (`wajibBolehIkutMeja` untuk gabung/check-in, `wajibBolehBukaMeja` untuk buka Meja) yang dipakai Dev 3, serta `KeanggotaanSaya.dibekukanSampai` untuk tampilan.
- Dev 5 membuat endpoint `GET/PUT /api/segmen/:id/konten` dan `.../konten/generate` untuk kelima aktivitas (cek izin, kunci edit, transaksi simpan, helper AI), serta komponen Flashcard dan Quiz. Dev 1 dan Dev 4 menambahkan bagian aktivitasnya (model, validasi, prompt AI, editor, tampilan).
- Dev 1 membuat **penampil tersinkron** (Next/Prev Host + ikut pindah lewat Realtime `tampilan`) yang dipakai ulang Dev 4 untuk Bedah soal dan Diskusi.
- Dev 3 memasang semua tampilan Challenge di kartu rundown saat segmennya berjalan, dan menutup quiz saat segmen berganti.
- Dev 2 membuat pemilih item Rak; Dev 3 memasangnya di form Buka Meja sebagai Materi Meja.

## Jadwal 7 hari

Alur inti (P0) selesai di akhir Hari 4. Karena Challenge bertambah, Challenge manual (P0) untuk Bedah soal dan Diskusi baru selesai Hari 5; generate AI di Hari 5–6. Rekomendasi Meja dari minat turun ke P2.

| Dev | Hari 1 · Fondasi | Hari 2 · P0 | Hari 3 · P0 | Hari 4 · P0 | Hari 5 · P1 | Hari 6 · P1/P2 | Hari 7 · Uji + demo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dev 1 | Migrasi & model akun + layout | Daftar, profil, topik | Timer solo + statistik | Presentasi + penampil tersinkron | Review Meja | AI Presentasi + Liga (P2) | QA |
| Dev 2 | Skema grup | Grup, gabung, permintaan | Grup, gabung, permintaan | Anggota dan izin | Rak + materi Meja | Leaderboard + laporan Owner & pembekuan | QA |
| Dev 3 | Skema meja | Buka Meja + detail | Gabung + QR check-in | Segmen + jam realtime | Pulang, batal, pg_cron | Polish + kick | QA |
| Dev 4 | Kunci Geoapify + kuota | Places + tempat umum | Peta Leaflet + cluster | Daftar + filter | Bedah soal + Diskusi (manual) | Notifikasi + AI Bedah soal & Diskusi | QA |
| Dev 5 | Sequelize, migrasi fondasi, deploy | RLS tanpa policy + blokir & lapor + endpoint konten | Flashcard (buat/edit) | Quiz + jawab + skor | Helper AI + generate Flashcard & Quiz | Data dummy Jaksel + AI P2 | Gladi demo |

```mermaid
gantt
    title Jadwal 7 hari (alur inti selesai akhir Hari 4)
    dateFormat X
    axisFormat Hari %s
    section Dev 1
    Migrasi akun + layout    :0, 1
    Daftar, profil, topik    :1, 2
    Timer solo + statistik   :2, 3
    Presentasi + penampil    :3, 4
    Review Meja              :4, 5
    AI Presentasi + Liga     :5, 6
    QA                       :6, 7
    section Dev 2
    Skema grup               :0, 1
    Grup, gabung, permintaan :1, 3
    Anggota dan izin         :3, 4
    Rak + materi Meja        :4, 5
    Leaderboard + laporan    :5, 6
    QA                       :6, 7
    section Dev 3
    Skema meja               :0, 1
    Buka Meja + detail       :1, 2
    Gabung + QR check-in     :2, 3
    Segmen + jam realtime    :3, 4
    Pulang, batal, pg_cron   :4, 5
    Polish + kick            :5, 6
    QA                       :6, 7
    section Dev 4
    Kunci Geoapify           :0, 1
    Places + tempat umum     :1, 2
    Peta + cluster           :2, 3
    Daftar + filter          :3, 4
    Bedah soal + Diskusi     :4, 5
    Notifikasi + AI          :5, 6
    QA                       :6, 7
    section Dev 5
    Sequelize + fondasi      :0, 1
    RLS, blokir, konten API  :1, 2
    Flashcard                :2, 3
    Quiz + skor              :3, 4
    Helper AI + generate     :4, 5
    Data dummy + AI P2       :5, 6
    Gladi demo               :6, 7
```

Tugas P2 (Liga, Fitur AI) dikerjakan hanya jika P0 dan P1 sudah aman. Hari 1 dimulai dengan rapat review skema dan [API Contract](api-contract.md) bersama; Dev 5 menyiapkan repo dan Supabase supaya semua bisa mulai di hari yang sama.

## Checklist per fitur

Sebuah fitur dianggap **selesai** jika: berjalan di URL Vercel, data tersimpan di Supabase, API route menolak akses yang tidak berhak (cek izin di server, karena Sequelize melewati RLS; RLS tanpa policy hanya menutup akses lewat anon key), tampil benar di layar HP, dan sudah dicoba developer lain.

### Dev 1 · Akun, timer, statistik, review, Presentasi

- [ ] Halaman daftar + lengkapi profil; tolak usia < 18 di server
- [ ] Pilih minat → topik awal otomatis
- [ ] Layout 4 tab (Timer, Peta, Grup, Profil)
- [ ] Timer solo Pomodoro/kustom, pulih setelah refresh
- [ ] Statistik Profil: hari/minggu/bulan, per topik, Solo vs Meja
- [ ] Presentasi: editor slide (judul, poin, catatan pembicara), simpan lewat endpoint konten, tampilan PPT di layar Host & peserta (P0)
- [ ] Penampil tersinkron: tombol Next/Prev Host → `POST /api/segmen/:id/tampilan` → event `tampilan`; dipakai ulang Bedah soal & Diskusi (P0)
- [ ] Generate slide dari topik presentasi → draf yang bisa diedit (P1)
- [ ] Review Meja: ringkasan, waktuku, catatan Host, 1 kalimat peserta (P1)
- [ ] Liga mingguan (P2)

### Dev 2 · Grup

- [ ] Buat/edit Grup publik/privat + link undangan
- [ ] Gabung Grup publik, gabung lewat kode, permintaan + persetujuan Grup privat
- [ ] Daftar anggota, tambah lewat username, keluarkan, izin buka Meja
- [ ] Tombol Buka Meja hanya untuk Owner/anggota berizin (UI + server)
- [ ] Rak: link + upload file maks. 10 MB, hanya anggota (P1)
- [ ] Pemilih item Rak + simpan/tampilkan Materi Meja (P1)
- [ ] Leaderboard mingguan & sepanjang waktu dari view (P1)
- [ ] Daftar laporan untuk Owner + tindakan abaikan / hapus konten / bekukan 3 hari (P1)
- [ ] Pembekuan: cek di gabung/check-in/buka Meja, keluarkan dari Meja terjadwal, batalkan lebih awal, notifikasi (P1)

### Dev 3 · Meja

- [ ] Form Buka Meja + rundown manual + patokan (teks & foto) + co-host
- [ ] Detail Meja, Gabung/batal gabung
- [ ] QR Host berganti tiap 60 detik + scan QR peserta untuk check-in
- [ ] Kartu rundown Host & peserta: segmen Selesai/Sekarang/Berikutnya + timer segmen
- [ ] Aksi jam: Mulai, Lanjut ke segmen berikutnya, Jeda/Lanjut, Selesai via Supabase Realtime (`terapkanAksi`)
- [ ] Lewati segmen + tambah segmen di akhir saat Meja berjalan
- [ ] Pulang duluan + hitung durasi + buat `study_sessions` sumber Meja
- [ ] Batalkan Meja, keluarkan peserta, `pg_cron` tutup/batal otomatis

### Dev 4 · Tempat, peta, notifikasi, Bedah soal & Diskusi

- [ ] API key Geoapify + pantau kuota/kredit harian
- [ ] Proxy Geoapify Autocomplete/Details + daftar putih kategori tempat umum + pusat kecamatan
- [ ] Peta: titik Meja publik, lingkaran privat di pusat kecamatan, clustering
- [ ] Tampilan Daftar + filter area, waktu, minat; urut terdekat
- [ ] Bedah soal: editor soal + jawaban, tampil soal per soal (penampil Dev 1), tombol "Tampilkan jawaban" per soal + event `jawaban_dibuka` (P0)
- [ ] Diskusi: editor teks pemantik, tampil satu per satu (penampil Dev 1) (P0)
- [ ] Generate AI: Bedah soal mode `jawab` (AI menjawab soal Host) dan `topik` (AI membuat soal + jawaban), pemantik Diskusi dari topik (P1)
- [ ] Notifikasi: Meja baru, permintaan gabung, Meja batal (P1)
- [ ] Rekomendasi sesuai minat (P2)

### Dev 5 · Fondasi, moderasi, Challenge, AI

- [ ] Repo Next.js, project Supabase, Sequelize (`src/lib/db.ts`, `sequelize-cli`, migrasi fondasi), deploy Vercel dengan `DATABASE_URL` pooler (Hari 1)
- [ ] Pasang `zod`, alias `@/contracts`, helper respons `ok()`/error dari `src/contracts/common.ts` (Hari 1)
- [ ] Cek setiap migrasi tabel menyalakan RLS tanpa policy + helper auth di API
- [ ] Blokir, saringan blokir di peta/profil, form Laporkan (anggota, Meja, item Rak; tolak target Owner)
- [ ] Endpoint konten bersama: `GET/PUT /api/segmen/:id/konten` (union per aktivitas, `kontenTerkunci`, transaksi ganti semua item, penyaringan isi rahasia) (P0)
- [ ] Flashcard: editor kartu (buat & edit sampai terkunci), tampil & balik kartu di HP peserta (P0)
- [ ] Quiz: editor soal pilihan ganda, layar jawab peserta, tutup saat segmen berganti, skor + pembahasan (P0)
- [ ] Helper AI bersama + `POST /api/segmen/:id/konten/generate` (draf divalidasi `SimpanKontenBody`); generate Flashcard & Quiz (P1)
- [ ] Seeder Sequelize: 10–15 Grup dan Meja di Jakarta Selatan, termasuk contoh konten kelima Challenge
- [ ] AI: saran rundown, ringkasan materi (P2)

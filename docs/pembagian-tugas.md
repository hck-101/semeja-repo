# Pembagian Tugas per Fitur

## Pemegang fitur

Setiap developer memegang fitur secara utuh (frontend, API, tabel, dan RLS-nya), supaya tidak saling menunggu.

| Dev | Fitur | User stories | Endpoint utama | Tabel |
| --- | --- | --- | --- | --- |
| Dev 1 | Akun & profil, timer solo, statistik, Review Meja, liga (P2) | US-01, 02, 03, 15, 21 | `/profile`, `/me`, `/users`, `/minat`, `/topics`, `/sessions`, `/stats`, `/meja/:id/review` | `profiles`, `minat`, `profile_minat`, `topics`, `study_sessions` |
| Dev 2 | Grup, anggota & izin, Rak, materi Meja dari Rak, leaderboard, penanganan laporan oleh Owner + pembekuan | US-04, 05, 06, 16, 17, 18, 25 | `/groups/*`, `/rak/*`, `/groups/:id/reports`, `/groups/:id/pembekuan` | `grup`, `grup_anggota`, `grup_permintaan`, `rak_item`, `meja_materi`, `grup_pembekuan`, view `leaderboard_grup` |
| Dev 3 | Meja: buka, gabung, check-in QR, jam Meja realtime, pulang, batal, tutup otomatis | US-07, 09, 10, 11, 12, 13 | `/groups/:id/meja`, `/meja/*` | `meja`, `meja_segmen`, `meja_peserta`, fungsi `tutup_meja_otomatis` |
| Dev 4 | Tempat (Geoapify), peta Leaflet, daftar & filter, notifikasi, rekomendasi | US-08, 19 | `/places/*`, `/discover/*`, `/notifications` | `tempat`, `notifikasi` |
| Dev 5 | Fondasi (repo, Supabase, deploy, RLS), blokir & kirim laporan, Challenge Flashcard & Quiz (manual P0, AI P1), data dummy, AI P2 | US-14, 20, 22, 23, 24, 26 | `/blocks`, `POST /reports`, `/segmen/*`, `/ai/*` | `blokir`, `laporan`, `flashcards`, `quiz_soal`, `quiz_jawaban` |

**Titik temu antar-dev**

- Dev 3 memakai pemilih tempat dari Dev 4 di form Buka Meja.
- Dev 3 membuat baris `study_sessions` sumber Meja; Dev 1 menampilkannya di statistik dan Review.
- Dev 2 menyediakan cek "anggota" dan "boleh buka Meja" yang dipakai Dev 3 dan Dev 4.
- Dev 5 menyediakan helper auth, RLS dasar, dan komponen tombol Blokir/Laporkan untuk semua halaman.
- Dev 2 menyediakan cek "sedang dibekukan" (`KeanggotaanSaya.dibekukanSampai`) yang dipakai Dev 3 saat gabung, check-in, dan buka Meja.
- Dev 5 membuat komponen Flashcard dan Quiz (layar Host & peserta); Dev 3 memasangnya di kartu rundown saat segmen Flashcard/Quiz berjalan, dan memanggil penutupan quiz saat segmen berganti.
- Dev 2 membuat pemilih item Rak; Dev 3 memasangnya di form Buka Meja sebagai Materi Meja.

## Jadwal 7 hari

Alur inti (P0) selesai di akhir Hari 4, sisanya untuk P1, P2, dan demo.

| Dev | Hari 1 · Fondasi | Hari 2 · P0 | Hari 3 · P0 | Hari 4 · P0 | Hari 5 · P1 | Hari 6 · P1/P2 | Hari 7 · Uji + demo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Dev 1 | Skema akun + layout | Daftar, profil, topik | Daftar, profil, topik | Timer solo + statistik | Review Meja | Liga (P2) | QA |
| Dev 2 | Skema grup | Grup, gabung, permintaan | Grup, gabung, permintaan | Anggota dan izin | Rak + materi Meja | Leaderboard + laporan Owner & pembekuan | QA |
| Dev 3 | Skema meja | Buka Meja + detail | Gabung + QR check-in | Segmen + jam realtime | Pulang, batal, pg_cron | Polish + kick | QA |
| Dev 4 | Kunci Geoapify + kuota | Places + tempat umum | Peta Leaflet + cluster | Daftar + filter | Notifikasi | Rekomendasi minat | QA |
| Dev 5 | Repo, deploy, Supabase | RLS + blokir & kirim laporan | Flashcard manual | Quiz manual + jawab + skor | Generate AI flashcard & quiz | Data dummy Jaksel + AI P2 | Gladi demo |

```mermaid
gantt
    title Jadwal 7 hari (P0 selesai akhir Hari 4)
    dateFormat X
    axisFormat Hari %s
    section Dev 1
    Skema akun + layout      :0, 1
    Daftar, profil, topik    :1, 3
    Timer solo + statistik   :3, 4
    Review Meja              :4, 5
    Liga (P2)                :crit, 5, 6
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
    Notifikasi               :4, 5
    Rekomendasi minat        :5, 6
    QA                       :6, 7
    section Dev 5
    Repo, deploy, Supabase   :0, 1
    RLS + blokir & laporan   :1, 2
    Flashcard manual         :2, 3
    Quiz manual + skor       :3, 4
    AI flashcard & quiz      :4, 5
    Data dummy + AI P2       :5, 6
    Gladi demo               :6, 7
```

Tugas P2 (Liga, Fitur AI) dikerjakan hanya jika P0 dan P1 sudah aman. Hari 1 dimulai dengan rapat review skema dan [API Contract](api-contract.md) bersama; Dev 5 menyiapkan repo dan Supabase supaya semua bisa mulai di hari yang sama.

## Checklist per fitur

Sebuah fitur dianggap **selesai** jika: berjalan di URL Vercel, data tersimpan di Supabase, RLS menolak akses yang tidak berhak, tampil benar di layar HP, dan sudah dicoba developer lain.

### Dev 1 · Akun, timer, statistik, review

- [ ] Halaman daftar + lengkapi profil; tolak usia < 18 di server
- [ ] Pilih minat → topik awal otomatis
- [ ] Layout 4 tab (Timer, Peta, Grup, Profil)
- [ ] Timer solo Pomodoro/kustom, pulih setelah refresh
- [ ] Statistik Profil: hari/minggu/bulan, per topik, Solo vs Meja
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

### Dev 4 · Tempat, peta, notifikasi

- [ ] API key Geoapify + pantau kuota/kredit harian
- [ ] Proxy Geoapify Autocomplete/Details + daftar putih kategori tempat umum + pusat kecamatan
- [ ] Peta: titik Meja publik, lingkaran privat di pusat kecamatan, clustering
- [ ] Tampilan Daftar + filter area, waktu, minat; urut terdekat
- [ ] Notifikasi: Meja baru, permintaan gabung, Meja batal (P1)
- [ ] Rekomendasi sesuai minat (P1)

### Dev 5 · Fondasi, moderasi, Challenge, AI

- [ ] Repo Next.js, project Supabase, migrasi skema, deploy Vercel (Hari 1)
- [ ] Pasang `zod`, alias `@/contracts`, helper respons `ok()`/error dari `src/contracts/common.ts` (Hari 1)
- [ ] RLS semua tabel + helper auth di API
- [ ] Blokir, saringan blokir di peta/profil, form Laporkan (anggota, Meja, item Rak; tolak target Owner)
- [ ] Flashcard: buat set manual, tampil & balik kartu di HP peserta, hapus set sebelum segmen mulai (tanpa edit)
- [ ] Quiz: editor soal pilihan ganda, layar jawab peserta, tutup saat segmen berganti, skor + pembahasan
- [ ] Generate AI: flashcard (langsung final) dan draf quiz (bisa diedit) dari topik (P1)
- [ ] Data dummy 10–15 Grup dan Meja di Jakarta Selatan, termasuk contoh flashcard & quiz
- [ ] AI: saran rundown, ringkasan materi (P2)

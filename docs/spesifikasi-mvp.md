# Semeja — Spesifikasi MVP

Per 6 Desember 2026.

## Ringkasan produk

Semeja adalah aplikasi web yang menggabungkan study timer dengan belajar bareng secara langsung di tempat umum. Pengguna bisa belajar solo dengan timer, atau membuka dan bergabung ke **Meja** (sesi belajar sekali pakai) di dalam **Grup** (komunitas permanen), lalu datang ke lokasinya.

- **Masalah:** aplikasi timer seperti YPT hanya mencatat belajar sendiri. Banyak orang belajar sendirian di kafe atau perpustakaan dan lebih termotivasi kalau ada teman, tapi tidak punya teman dengan jadwal dan tempat yang cocok.
- **Solusi:** peta Meja yang sedang atau akan berlangsung, lengkap dengan materi, rundown, dan patokan tempat, sehingga orang bisa datang dan belajar bareng.
- **Target MVP:** pengguna 18+ (mahasiswa dan umum). Komunitas uji pertama: English club di satu kota (Jakarta Selatan).
- **Metrik sukses utama:** persentase Meja yang didatangi minimal 1 orang selain Host, diukur dari check-in QR. Jumlah pendaftar bukan ukuran keberhasilan.
- **Batas waktu:** 1 minggu, tim 5 orang, coding dibantu AI. Semua fitur sudah disetujui instruktur dan dikerjakan berurutan menurut prioritas (lihat bagian Prioritas).

## Istilah

| Istilah | Arti |
| --- | --- |
| Grup | Komunitas permanen, misal "English Club Jaksel" atau "Kelas TI-3A". Bisa publik atau privat. |
| Meja | Sesi belajar sekali pakai di dalam Grup, dengan materi, tanggal, jam, lokasi, dan rundown. Setelah selesai menjadi riwayat. |
| Owner | Pembuat Grup. Mengelola anggota dan memberi izin membuka Meja. |
| Host | Anggota yang membuka Meja (Owner atau anggota yang diberi izin). |
| Co-host | Anggota yang ditunjuk Host untuk menggantikannya: menampilkan QR dan memulai Meja. |
| Patokan | Petunjuk menemukan rombongan di lokasi, berupa teks dan foto opsional. |
| Rak | Tempat berbagi materi di level Grup: link (YouTube, Drive) dan file. |
| Gabung Meja | Mendaftar ke Meja sebelum hari H (seperti RSVP). |
| Check-in | Scan QR di HP Host/Co-host saat tiba di lokasi. Bukti kehadiran fisik. |
| Segmen | Satu bagian rundown Meja: aktivitas + durasi rencana, misal "Flashcard 20 m". Host memindahkan segmen saat Meja berjalan. |
| Jeda | Istirahat mendadak di luar rundown (misal adzan, listrik mati). Waktunya tidak dihitung. |
| Challenge | Segmen kegiatan belajar bersama: Flashcard, Quiz, Presentasi, Bedah soal, atau Diskusi. |
| Materi Meja | Item Rak (link atau file) yang dilampirkan Host ke sebuah Meja. |
| Pembekuan | Hukuman dari Owner: pengguna tidak bisa gabung Meja, check-in, atau membuka Meja di Grup itu selama 3 hari. |

## Registrasi & profil

Pendaftaran mewajibkan usia 18+ dan minimal 1 minat belajar.

| Field | Wajib | Catatan |
| --- | --- | --- |
| Nama | Ya | Boleh kembar. |
| Username | Ya | Unik. Dipakai untuk mencari dan mengundang anggota. |
| Tanggal lahir | Ya | Usia di bawah 18 tahun ditolak. Tanggal lahir tidak ditampilkan ke orang lain. |
| Pendidikan terakhir | Tidak | |
| Minat belajar | Ya, minimal 1 | Dipakai untuk template topik dan rekomendasi Meja di peta. |
| Bio | Tidak | Teks singkat tentang diri, seperti bio Instagram. |

**Profil** (salah satu dari 4 tab: Timer, Peta, Grup, Profil) menampilkan nama, username, bio, minat, statistik belajar (solo + Meja), riwayat Meja, dan Grup yang diikuti. Di profil orang lain ada tombol Blokir; Laporkan tersedia di dalam konteks Grup.

## Belajar solo

Belajar solo tidak pernah tampil di peta. Kalau pengguna ingin ditemani, ia membuka Meja.

**Topik**

- Topik awal dibuat otomatis dari minat saat daftar (misal minat Bahasa Inggris → topik "English").
- Pengguna bisa mengedit, menghapus, dan menambah topik.

**Timer**

- Pilih topik, lalu mulai.
- Mode Pomodoro (default 25 menit fokus / 5 menit istirahat) atau durasi kustom.
- Server menyimpan jam mulai dan jam selesai. Detik berjalan dihitung di perangkat, jadi tidak perlu kirim data tiap detik.

**Statistik**

- Total waktu per hari, minggu, dan bulan, per topik.
- Setiap catatan waktu punya sumber: **Solo** atau **Meja**, dan statistik menampilkan keduanya serta totalnya.

**Liga (prioritas P2)**

- Berbasis total waktu belajar mingguan, mirip Duolingo.
- 20 orang per liga, 5 teratas naik dan 5 terbawah turun.
- Waktu peserta lain tampil berjalan live (dihitung dari jam mulai mereka).
- Liga dibuka dari tab sendiri, tidak tampil di layar timer.
- Timer yang dibiarkan berjalan saat tidur tetap dihitung. Ini risiko yang diterima untuk MVP.

## Grup

Privasi diatur di level Grup, dan semua Meja di dalamnya mengikuti aturan Grup.

| Aspek | Grup publik | Grup privat |
| --- | --- | --- |
| Cara bergabung | Siapa pun langsung bisa gabung | Kirim permintaan + pesan perkenalan, Owner menyetujui atau menolak |
| Lokasi Meja | Hanya tempat umum dari peta (kafe, perpustakaan, coworking, kampus) | Bebas, termasuk rumah/kos |
| Yang dilihat non-anggota | Alamat persis | Area/kecamatan saja (misal "Area Blok M") |
| Tampilan di peta | Titik di lokasi persis | Lingkaran area, berlabel "Privat" |

**Anggota & peran**

- Owner menambah anggota lewat username atau link undangan (untuk dibagikan di WhatsApp).
- Owner memberi izin "boleh buka Meja" ke anggota tertentu. Tombol Buka Meja hanya tampil untuk Owner dan anggota yang punya izin ini.
- Owner bisa mengeluarkan anggota.

**Rak (materi bersama)**

- Letaknya di Grup, karena materi dipakai lintas Meja.
- Isi: link (YouTube, Google Drive) dan upload file.
- Batas upload: PDF, gambar, dan dokumen; maksimal 10 MB per file. Hanya anggota Grup yang bisa membuka.
- Di Meja, Host bisa melampirkan item dari Rak sebagai **Materi Meja**. Peserta membukanya langsung dari halaman Meja tanpa mencari di Rak. Upload file baru tetap lewat Rak, bukan dari Meja.

**Leaderboard Grup**

- Ranking antar anggota berdasarkan total waktu belajar di Meja-Meja Grup itu. Leaderboard hanya ada di Grup, tidak di Meja.
- Default **mingguan** (reset setiap Senin), supaya anggota baru tetap bisa bersaing. Tab tambahan "Sepanjang waktu".
- Waktu istirahat dan waktu solo tidak dihitung, supaya yang juara adalah anggota yang rutin datang ke Meja. Contoh: "1. Rina 6 j 20 m (4 Meja)". Highlight antar Meja (misal "Meja paling ramai minggu ini") adalah fitur lanjutan P2.

## Meja

Setiap Meja wajib berada di dalam Grup dan punya jam mulai. Jam selesai rencana = jam mulai + total durasi segmen. Status Meja: **Terjadwal → Berlangsung → Selesai**, atau **Dibatalkan**; selama berlangsung Meja bisa sedang di segmen **Istirahat** atau sedang **Jeda**.

**Form Buka Meja**

| Field | Wajib | Catatan |
| --- | --- | --- |
| Mata pelajaran | Ya | Misal Biologi |
| Topik | Ya | Misal Sistem rangka dan otot |
| Tanggal & jam mulai | Ya | Misal Sabtu 13.00. Jam selesai dihitung otomatis dari total durasi segmen. |
| Lokasi | Ya | Lokasi terkini atau cari nama/alamat (seperti Gojek). Grup publik hanya tempat umum. |
| Patokan | Tidak | Teks + foto, misal "meja panjang dekat jendela, lt. 2" |
| Materi dari Rak | Tidak | Pilih link/file dari Rak Grup untuk ditampilkan di halaman Meja |
| Rundown (segmen) | Tidak | Urutan segmen: aktivitas · durasi rencana · catatan. Diisi manual atau dari saran AI (P2). Segmen Challenge diberi topik; kontennya disiapkan per segmen (lihat Challenge). Tanpa rundown, Host memilih durasi dan Meja punya satu segmen "Belajar mandiri". |
| Suasana | Tidak | Misal tenang, diskusi aktif |
| Co-host | Tidak | Pengganti jika Host berhalangan |
| Kapasitas | — | Tanpa batas di MVP |

**Rundown** berisi urutan **segmen**: *aktivitas · durasi rencana · catatan*, misal Diskusi 30 m → Istirahat 10 m → Flashcard 20 m → Bedah soal 40 m. Jam mulai tiap segmen dihitung otomatis dari jam mulai Meja. Aktivitas yang bisa dipilih: **Belajar mandiri**, **Istirahat**, dan lima jenis **Challenge**: Flashcard, Quiz, Presentasi, Bedah soal, Diskusi. Segmen **Istirahat** tidak dihitung sebagai waktu belajar.

**Menjalankan segmen**

- Kartu rundown menampilkan segmen Selesai (realita / rencana), Sekarang, dan Berikutnya, plus timer segmen yang sedang berjalan.
- Host atau Co-host menekan **Lanjut ke [segmen berikutnya]**. Pindah segmen tidak otomatis: segmen yang molor tetap berjalan dan angkanya ditandai merah ("34 m / rencana 30 m").
- Tombol **Jeda** untuk istirahat mendadak di luar rundown; waktu jeda tidak dihitung.
- Selama Meja berjalan, Host boleh **melewati** segmen yang belum dimulai dan **menambah satu segmen di akhir** (misal "+15 m diskusi lanjutan"). Mengubah urutan segmen di luar MVP.
- Peserta melihat kartu yang sama tanpa tombol; kartu berpindah lewat Realtime.
- Notifikasi bunyi/getar saat segmen berganti: fitur lanjutan.

**Challenge**

Setiap segmen Challenge punya **topik** (diisi di form rundown) dan **konten** yang disiapkan Host atau Co-host dari halaman Meja. Semua konten bisa ditulis manual (P0) atau dibuat AI dari topik (P1). Hasil AI selalu berupa **draf yang bisa diedit** sebelum disimpan, dan konten yang sudah disimpan tetap bisa diedit.

| Aktivitas | Yang disiapkan Host | Saat segmen berjalan |
| --- | --- | --- |
| Flashcard | Kartu (depan · belakang). Manual, atau AI membuat kartu dari topik lalu Host mengedit. | Peserta membuka dan membalik kartu di HP masing-masing. |
| Quiz | Soal pilihan ganda (2–4 pilihan, 1 jawaban benar, pembahasan opsional). Manual, atau AI membuat soal dari topik lalu Host mengedit. | Peserta yang sudah check-in menjawab di HP; setiap soal dijawab sekali, tanpa tahu benar/salah. Saat Host pindah segmen, quiz ditutup dan semua peserta melihat **skor tiap peserta** dan pembahasan. Soal yang tidak dijawab dihitung salah. |
| Presentasi | Slide (judul + 1–6 poin + catatan pembicara opsional). Host mengetik topik presentasi, AI membuat poin-poinnya dalam bentuk slide, lalu Host mengedit; atau Host membuat slide sendiri. | Tampil seperti PPT. Host menekan **Next/Prev**, layar semua peserta ikut pindah. Catatan pembicara hanya terlihat Host. |
| Bedah soal | Daftar soal + jawaban/pembahasan, dengan tiga cara: (1) Host menulis soal dan jawabannya; (2) Host menulis soal, AI menulis jawabannya; (3) Host hanya mengetik topik, AI menulis soal dan jawabannya. Semua hasil bisa diedit. | Host menampilkan soal satu per satu (**Next/Prev**, tersinkron). Jawaban **tersembunyi** sampai Host menekan "Tampilkan jawaban" untuk soal itu. |
| Diskusi | Teks pemantik diskusi (pertanyaan atau pernyataan pembuka). Host mengetik topik diskusi, AI membuat beberapa pemantik, lalu Host mengedit; atau Host menulis sendiri. | Host menampilkan pemantik satu per satu (**Next/Prev**, tersinkron) sementara peserta berdiskusi. |

- **Batas edit:** konten bisa diubah sampai Meja dimulai **atau** jam mulai rencana Meja sudah lewat, mana yang lebih dulu. Setelah itu semua konten Challenge di Meja itu terkunci.
- Segmen Challenge yang belum ada kontennya tetap bisa berjalan sebagai timer biasa; Host melihat peringatan "Belum ada konten" di halaman Meja dan di kartu rundown.
- Skor quiz hanya untuk Meja itu; tidak masuk leaderboard Grup (leaderboard tetap dari waktu belajar).

**Alur Meja**

1. Host membuka Meja. Anggota Grup mendapat notifikasi, dan Meja muncul di peta.
2. Pengguna menekan **Gabung Meja** (di Grup publik otomatis ikut masuk Grup; di Grup privat harus disetujui dulu).
3. Di lokasi, Host atau Co-host menampilkan **QR**, dan peserta men-scan untuk **check-in**.
4. Host atau Co-host menekan **Mulai**, lalu **Lanjut ke [segmen berikutnya]** sesuai rundown. Segmen Istirahat dan tombol **Jeda** berlaku untuk semua peserta. Peta menampilkan jumlah peserta, aktivitas yang sedang berjalan, dan "aktif X menit lalu".
5. Waktu tiap peserta = jam Meja tanpa istirahat dan jeda, sejak ia check-in sampai Meja selesai atau ia menekan **Pulang duluan**. Waktu ini masuk statistik pribadi (sumber **Meja**) dan leaderboard Grup.
6. Saat Host menekan Lanjut di segmen terakhir atau menekan **Selesai**, Meja tertutup dan **Review Meja** dibuka. Jika Host lupa, Meja selesai otomatis 60 menit setelah jam selesai rencana. Rencana vs realisasi diambil dari jam Meja dan segmen.

**Batal**

- Host menekan **Batalkan Meja** (alasan opsional). Semua yang sudah gabung mendapat notifikasi.
- Jika 30 menit setelah jam mulai tidak ada yang check-in, Meja otomatis dibatalkan.
- Meja batal tetap masuk riwayat dengan status Dibatalkan.

**Review Meja**

- Ringkasan Meja: jumlah yang hadir, waktu rencana vs realisasi (misal rencana 2 jam, realisasi 1 jam 20 menit), dan total jam belajar bersama (misal "5 orang · 8 jam"). Waktu tiap peserta tidak ditampilkan sebagai daftar atau peringkat; setiap orang hanya melihat waktunya sendiri ("Kamu belajar 1 j 40 m"), yang tetap masuk statistik pribadi dan leaderboard Grup.
- Grafik **rencana vs realita per segmen** (misal Diskusi 30 m / 34 m, Flashcard 20 m / 18 m); segmen yang dilewati ditandai "dilewati".
- Hasil setiap segmen Quiz: skor tiap peserta dan pembahasan soal.
- Daftar peserta yang check-in.
- Review materi: catatan Host, satu kalimat pemahaman dari tiap peserta, dan ringkasan materi buatan AI (P2).
- Setelah selesai, Meja hanya bisa dilihat sebagai riwayat.

## Peta & penemuan

Peta menampilkan Meja yang terjadwal hari ini dan yang sedang berlangsung, dengan **satu titik per lokasi** (bukan per Grup), karena satu tempat bisa berisi beberapa Meja dari Grup berbeda.

- **Grup publik:** titik di lokasi persis.
- **Grup privat:** lingkaran area/kecamatan berlabel "Privat", tanpa titik persis. Pusat lingkaran ada di titik tengah kecamatan, bukan di lokasi asli, supaya alamat tidak bisa ditebak. Beberapa Meja privat di area yang sama digabung menjadi satu lingkaran (misal "Area Blok M · 3 Meja privat").
- **Clustering:** titik yang berdekatan digabung menjadi angka dan terpecah saat di-zoom. Peta hanya memuat area yang sedang terlihat, supaya tetap ringan.
- **Klik titik:** daftar Meja di tempat itu, berisi nama Grup, mata pelajaran/topik, jam, jumlah peserta ("4 orang · Bahasa Inggris"), label Publik/Privat, dan "aktif X menit lalu".
- **Daftar (alternatif peta):** tab Peta punya tombol Peta | Daftar. Tampilan Daftar memuat Meja yang sama, dikelompokkan per Grup dan diurutkan dari yang terdekat; klik nama Grup untuk membuka Meja-Mejanya. Filter berlaku di kedua tampilan: area (misal Jakarta Selatan, atau Sekitar saya), waktu (Berlangsung sekarang, Hari ini, Minggu ini), dan minat.
- **Rekomendasi:** Meja yang cocok dengan minat pengguna ditampilkan lebih dulu.
- Daftar nama peserta hanya terlihat oleh sesama peserta Meja.

## Keamanan, privasi & moderasi

Karena Semeja mempertemukan orang asing secara fisik, fitur keamanan dasar masuk prioritas utama.

- Hanya pengguna 18+ (dari tanggal lahir saat daftar).
- Meja di Grup publik hanya bisa memakai tempat umum dari peta. Rumah/kos hanya bisa di Grup privat.
- Alamat persis Grup privat hanya terlihat oleh anggota.
- Tombol **Blokir** di profil dan Meja. Pengguna yang diblokir tidak bisa melihat Meja dan profil orang yang memblokirnya.
- Tombol **Laporkan** pada anggota, Meja, dan item Rak di dalam sebuah Grup.
- Owner bisa mengeluarkan anggota Grup; Host bisa mengeluarkan peserta Meja.
- File di Rak hanya bisa dibuka anggota Grup, dengan batas tipe dan ukuran.

**Laporan & pembekuan (tanpa admin)**

Semeja tidak punya admin. Setiap laporan ditangani **Owner Grup** tempat masalah itu terjadi.

- Siapa pun anggota Grup bisa melaporkan anggota lain, Meja, atau item Rak di Grup itu, dengan alasan (pelecehan, spam, konten tidak pantas, akun palsu, keamanan, lainnya) dan detail opsional.
- Owner melihat daftar laporan di halaman Grup, lalu memilih tindakan:
    - **Abaikan**: laporan ditutup.
    - **Hapus konten**: item Rak dihapus, atau Meja dibatalkan.
    - **Bekukan pengguna 3 hari**: pengguna tetap anggota dan masih bisa melihat Grup dan Rak, tapi tidak bisa Gabung Meja, check-in, atau membuka Meja di Grup itu selama 3 × 24 jam. Jika ia sudah tergabung di Meja yang akan datang, ia dikeluarkan dari Meja itu. Pembekuan berakhir otomatis; Owner bisa membatalkannya lebih awal.
    - Owner juga tetap bisa **mengeluarkan anggota** dari Grup.
- Pengguna yang dibekukan dan pelapor mendapat notifikasi; identitas pelapor tidak ditampilkan ke pengguna yang dilaporkan.
- **Owner tidak bisa dilaporkan**, dan tidak ada pihak yang menangani laporan terhadap Owner atau Grup itu sendiri. Jika Owner atau Grup bermasalah, anggota disarankan memblokir dan keluar dari Grup. Risiko ini diterima untuk MVP (lihat PRD).

## Prioritas pengerjaan & pembagian tim

Semua fitur yang sudah disetujui instruktur tetap dikerjakan, dengan urutan supaya alur inti (buka Meja → datang → check-in) pasti bisa didemokan walaupun waktu habis.

- **P0 (hari 1–4):** wajib jalan untuk demo.
- **P1 (hari 5–6):** melengkapi pengalaman.
- **P2 (hari 6–7, jika sempat):** saran rundown AI, ringkasan AI, dan liga.
- **Hari 7:** integrasi, uji alur end-to-end, siapkan demo.

| Fitur | Prioritas | PIC |
| --- | --- | --- |
| Registrasi, login, profil, cek 18+ | P0 | Dev 1 |
| Timer solo, topik dari minat, statistik solo/Meja | P0 | Dev 1 |
| Grup publik/privat, anggota, izin buka Meja, link undangan | P0 | Dev 2 |
| Buka Meja (form, lokasi, patokan, rundown manual) | P0 | Dev 3 |
| Gabung Meja, check-in QR, jalankan segmen (lanjut, jeda, lewati, tambah), auto-selesai/batal | P0 | Dev 3 |
| Peta (titik per lokasi, area privat, clustering) + daftar | P0 | Dev 4 |
| Blokir, laporkan, keluarkan anggota/peserta | P0 | Dev 5 |
| Flashcard & Quiz manual (buat, edit), jawab quiz di HP + skor | P0 | Dev 5 |
| Presentasi manual + penampil slide tersinkron (Next/Prev) | P0 | Dev 1 |
| Bedah soal manual (tampilkan jawaban per soal) + Diskusi manual | P0 | Dev 4 |
| Materi Meja dari Rak | P1 | Dev 2 |
| Review Meja (waktu, peserta, catatan Host, 1 kalimat peserta) | P1 | Dev 1 |
| Rak: link + upload file | P1 | Dev 2 |
| Leaderboard Grup mingguan | P1 | Dev 2 |
| Penanganan laporan oleh Owner + pembekuan 3 hari | P1 | Dev 2 |
| Generate AI untuk lima Challenge (draf yang bisa diedit) + helper AI bersama | P1 | Dev 5 (helper, Flashcard, Quiz), Dev 1 (Presentasi), Dev 4 (Bedah soal, Diskusi) |
| Notifikasi (Meja baru, permintaan gabung, Meja batal) | P1 | Dev 4 |
| Rekomendasi Meja dari minat | P2 | Dev 4 |
| Saran rundown AI | P2 | Dev 5 |
| Ringkasan materi AI di Review Meja | P2 | Dev 5 |
| Liga mingguan | P2 | Dev 1 |

Urutan ini juga dipakai untuk menjelaskan ke instruktur: semua fitur ada di rencana, dan jika ada yang belum selesai, alur inti tetap utuh.

## Di luar MVP & keputusan teknis

**Di luar MVP:** Meja tanpa Grup, chat di dalam Meja, batas kapasitas Meja, verifikasi identitas/usia, anti-curang timer, pengguna di bawah 18 tahun.

**Keputusan teknis**

- **Stack:** Next.js + TypeScript di Vercel; **Sequelize** sebagai ORM ke **PostgreSQL** (+ PostGIS) yang di-hosting Supabase; Supabase juga dipakai untuk Auth, Storage, dan **Realtime** Broadcast. Semua cek izin ditulis di API route karena Sequelize melewati RLS. Detail di [ADR-0014](adr/0014-sequelize-postgres.md).
- **Peta & tempat:** Leaflet untuk peta web, dengan tile OpenStreetMap/Carto dan clustering; Geoapify untuk autocomplete, detail tempat, dan geocoding pusat kecamatan. Tampilkan atribusi peta serta data sesuai syarat sumber.
- **Tempat umum:** kategori Geoapify dicocokkan dengan daftar putih di kode (`catering.cafe`, `catering.restaurant`, `education.library`, `education.university`, `education.college`, `commercial.books`, `commercial.shopping_mall`, `office.coworking`). Tempat di luar daftar hanya boleh untuk Grup privat.
- **Demo bootcamp:** database diisi data contoh 10–15 Grup dan Meja di Jakarta Selatan supaya peta dan daftar terlihat hidup.
- **Setelah bootcamp:** 2–3 kafe/coworking mitra dan Meja rutin tim (misal Sabtu 14.00) untuk mengisi peta di minggu-minggu awal.

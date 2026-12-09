# Semeja — PRD

Per 6 Desember 2026. Semeja MVP dibangun oleh 5 developer dalam 1 minggu dengan Next.js + TypeScript (Vercel), Sequelize + PostgreSQL (di-hosting Supabase), serta Supabase Auth, Storage, dan Realtime. Aturan produk yang detail ada di [Spesifikasi MVP](spesifikasi-mvp.md).

## Latar belakang & tujuan

Aplikasi study timer seperti YPT hanya mencatat belajar sendiri. Banyak pelajar dan pekerja belajar sendirian di kafe atau perpustakaan, padahal lebih termotivasi kalau ditemani, tapi tidak punya teman dengan jadwal dan tempat yang cocok.

Semeja menggabungkan study timer dengan **Meja**: sesi belajar bareng di tempat nyata, dibuka di dalam **Grup** komunitas, dan bisa ditemukan lewat peta atau daftar.

**Tujuan MVP**

1. Membuktikan bahwa orang mau membuka Meja dan orang lain mau datang (diukur dari check-in QR).
2. Menyediakan timer solo dan statistik yang cukup baik untuk dipakai harian.
3. Menjaga keamanan: hanya 18+, lokasi privat tidak bocor, ada blokir dan laporan.

**Bukan tujuan MVP:** monetisasi, aplikasi native, chat, admin platform, dan pengguna di bawah 18 tahun.

## Pengguna & persona

| Persona | Siapa | Kebutuhan utama |
| --- | --- | --- |
| Pelajar mandiri | Mahasiswa/pekerja 18+ yang sering belajar sendirian di kafe | Menemukan orang yang sedang belajar di dekatnya dan ikut bergabung |
| Owner Grup | Pengurus komunitas, misal English Club Jaksel | Mengelola anggota, menjadwalkan Meja rutin, berbagi materi, menangani laporan di grupnya |
| Host Meja | Anggota yang diberi izin membuka Meja | Membuat Meja dengan rundown, mencatat siapa yang datang, mengatur jam belajar |

Komunitas uji pertama: English club di Jakarta Selatan.

## User stories & kriteria penerimaan

| ID | Sebagai | Saya ingin | Kriteria penerimaan | Prioritas |
| --- | --- | --- | --- | --- |
| US-01 | Pengguna baru | Mendaftar dengan nama, username, tanggal lahir, dan minat | Usia < 18 ditolak di server; username unik; minimal 1 minat; topik awal dibuat dari minat | P0 |
| US-02 | Pengguna | Belajar solo dengan timer Pomodoro atau kustom | Sesi tersimpan dengan jam mulai/selesai; tetap benar setelah halaman di-refresh; tidak tampil di peta | P0 |
| US-03 | Pengguna | Melihat statistik di Profil | Total per hari/minggu/bulan dan per topik; dipisah sumber Solo dan Meja | P0 |
| US-04 | Owner | Membuat Grup publik atau privat | Visibilitas tersimpan; Owner otomatis jadi anggota; ada link undangan | P0 |
| US-05 | Pengguna | Bergabung ke Grup | Publik: langsung jadi anggota. Privat: kirim permintaan + pesan, Owner setuju/tolak, pemohon dapat notifikasi | P0 |
| US-06 | Owner | Memberi izin buka Meja ke anggota | Tombol Buka Meja hanya tampil untuk Owner dan anggota berizin; dicek juga di server | P0 |
| US-07 | Host | Membuka Meja | Wajib: mapel, topik, tanggal & jam mulai, lokasi, minimal 1 segmen (atau durasi). Jam selesai dihitung dari total segmen. Grup publik hanya bisa memilih tempat umum. Patokan, suasana, co-host opsional | P0 |
| US-08 | Pengguna | Menemukan Meja lewat peta atau daftar | Filter area, waktu, minat; publik = titik lokasi; privat = lingkaran di pusat kecamatan; daftar urut dari terdekat | P0 |
| US-09 | Pengguna | Gabung Meja | Peserta tercatat; Meja privat hanya bisa digabung anggota | P0 |
| US-10 | Peserta | Check-in dengan scan QR | Token QR berganti tiap 60 detik; check-in hanya saat Meja terjadwal hari itu atau berlangsung; waktu dihitung sejak check-in | P0 |
| US-11 | Host | Menjalankan rundown per segmen | Mulai, Lanjut ke segmen berikutnya, Jeda/Lanjut, Selesai, lewati segmen, tambah segmen di akhir; tersinkron ke semua peserta dalam 2 detik; segmen Istirahat dan jeda tidak dihitung; segmen molor ditandai | P0 |
| US-12 | Peserta | Pulang duluan | Waktunya berhenti dihitung saat tombol ditekan | P0 |
| US-13 | Sistem | Menutup atau membatalkan Meja otomatis | Selesai 60 menit setelah jam selesai rencana jika Host belum menekan Selesai; batal jika 30 menit setelah jam mulai tidak ada check-in; peserta diberi notifikasi | P0 |
| US-14 | Pengguna | Memblokir dan melaporkan | Blokir di profil dan Meja; yang diblokir tidak melihat Meja dan profil pemblokir. Laporan (anggota, Meja, item Rak) dikirim ke Owner Grup terkait; Owner tidak bisa dilaporkan | P0 |
| US-22 | Host | Menyiapkan Flashcard untuk segmen | Buat dan edit kartu manual (depan · belakang) sebelum Meja dimulai atau jam mulai rencana lewat; peserta membuka dan membalik kartu di HP | P0 |
| US-23 | Host | Menyiapkan Quiz untuk segmen | Soal pilihan ganda manual (2–4 pilihan, 1 benar, pembahasan opsional); bisa diedit sebelum Meja dimulai atau jam mulai rencana lewat | P0 |
| US-24 | Peserta | Mengerjakan Quiz di Meja | Hanya peserta yang sudah check-in; tiap soal dijawab sekali; saat segmen berganti quiz ditutup dan semua peserta melihat skor tiap peserta + pembahasan | P0 |
| US-27 | Host | Menyiapkan dan menampilkan Presentasi | Slide (judul + 1–6 poin + catatan pembicara) dibuat/diedit manual sebelum Meja dimulai atau jam mulai rencana lewat; saat segmen berjalan Host menekan Next/Prev dan layar semua peserta ikut pindah dalam 2 detik | P0 |
| US-28 | Host | Menyiapkan dan menjalankan Bedah soal | Soal + jawaban ditulis manual sebelum Meja dimulai atau jam mulai rencana lewat; saat berjalan soal tampil satu per satu (tersinkron), jawaban tersembunyi sampai Host menekan "Tampilkan jawaban" | P0 |
| US-29 | Host | Menyiapkan dan menjalankan Diskusi | Teks pemantik ditulis manual sebelum Meja dimulai atau jam mulai rencana lewat; saat berjalan pemantik tampil satu per satu (tersinkron) | P0 |
| US-15 | Peserta | Melihat Review Meja | Jumlah hadir, rencana vs realisasi, grafik rencana vs realita per segmen, total jam bersama, waktuku, catatan Host, 1 kalimat tiap peserta | P1 |
| US-16 | Anggota | Berbagi materi di Rak | Link dan file (PDF/gambar/dokumen, maks. 10 MB); hanya anggota bisa membuka | P1 |
| US-17 | Anggota | Melihat leaderboard Grup | Mingguan (reset Senin) dan sepanjang waktu; hanya waktu Meja grup itu | P1 |
| US-18 | Owner | Menangani laporan di Grup | Daftar laporan Grup; tindakan abaikan, hapus konten (item Rak/batalkan Meja), atau bekukan pengguna 3 hari (tidak bisa gabung Meja, check-in, atau membuka Meja di Grup itu); bisa membatalkan pembekuan lebih awal | P1 |
| US-25 | Host | Melampirkan materi dari Rak ke Meja | Pilih item Rak Grup di form/halaman Meja; peserta membukanya dari halaman Meja | P1 |
| US-26 | Host | Generate konten Challenge dengan AI | Dari topik yang diketik Host: kartu Flashcard, soal Quiz, slide Presentasi, pemantik Diskusi, dan Bedah soal (AI menjawab soal dari Host, atau membuat soal + jawaban dari topik). Hasil selalu draf yang bisa diedit sebelum disimpan | P1 |
| US-19 | Pengguna | Menerima notifikasi | Meja baru di Grup, permintaan gabung, Meja batal | P1 |
| US-20 | Host | Dibantu AI | Saran rundown dan ringkasan materi di Review | P2 |
| US-21 | Pengguna | Ikut liga mingguan | 20 orang per liga, 5 teratas naik, 5 terbawah turun | P2 |

## Ruang lingkup & prioritas

- **P0 (hari 2–4), wajib untuk demo:** US-01 sampai US-14, US-22 sampai US-24, US-27 sampai US-29.
- **P1 (hari 5–6):** US-15 sampai US-19, US-25, US-26.
- **P2 (hari 6–7, jika sempat):** US-20, US-21, dan highlight "Meja paling ramai minggu ini".
- **Di luar MVP:** Meja tanpa Grup, chat, batas kapasitas Meja, verifikasi identitas, anti-curang timer, pengguna di bawah 18 tahun, aplikasi native.

Platform: web app mobile-first (dibuka di browser HP), dengan 4 tab utama: Timer, Peta, Grup, Profil.

## Metrik sukses

| Metrik | Cara mengukur | Target uji coba 1 bulan |
| --- | --- | --- |
| Meja yang didatangi (utama) | % Meja selesai dengan ≥ 1 check-in selain Host | ≥ 50% |
| Peserta per Meja | Rata-rata check-in per Meja selesai | ≥ 3 orang |
| Grup aktif | Grup dengan ≥ 1 Meja selesai per minggu | ≥ 3 Grup |
| Retensi mingguan | % pengguna yang belajar (solo atau Meja) minggu berikutnya | ≥ 30% |

Target ini perkiraan awal untuk uji coba di satu kota, bukan untuk demo bootcamp.

## Asumsi, risiko & batasan

| Risiko | Dampak | Mitigasi |
| --- | --- | --- |
| Peta kosong saat rilis | Orang menutup aplikasi | Demo: data contoh 10–15 Grup/Meja di Jaksel. Rilis: kafe mitra + Meja rutin tim |
| Orang asing bertemu langsung | Masalah keamanan | Hanya 18+, Meja publik hanya di tempat umum, alamat privat disaring di server, blokir, laporan ke Owner, pembekuan 3 hari |
| Tidak ada admin platform | Owner atau Grup yang bermasalah tidak bisa ditindak siapa pun | Diterima untuk MVP; anggota memblokir dan keluar dari Grup. Pertimbangkan jalur laporan ke tim Semeja sebelum rilis publik |
| Tanggal lahir bisa dipalsukan | Pengguna di bawah umur lolos | Diterima untuk MVP; verifikasi menyusul |
| Timer dibiarkan jalan | Leaderboard tidak adil | Leaderboard hanya dari waktu Meja (butuh check-in QR) |
| Waktu 1 minggu | Fitur tidak selesai | Urutan P0 → P1 → P2; alur inti selesai lebih dulu |
| Cek izin terlewat di API route | Data privat (alamat, Rak, kunci quiz) bisa bocor karena Sequelize melewati RLS | Satu helper izin bersama per fitur, RLS tanpa policy untuk menutup akses anon key, review PR wajib cek izin |
| Banyak fitur AI dalam 1 minggu | Fitur Challenge tidak selesai | Semua konten bisa diisi manual (P0); AI di P1 lewat satu helper bersama |
| Batas paket gratis | Supabase tertidur setelah 7 hari tanpa aktivitas; kuota Geoapify | Buka project sebelum demo; pantau pemakaian kredit Geoapify dan batasi permintaan |

# User Flow

## Alur utama: peserta ikut Meja

Waktu Meja baru dihitung setelah peserta datang dan scan QR.

```mermaid
flowchart TD
    A["Buka tab Peta<br/>tampilan Peta atau Daftar"] --> B["Filter<br/>area · waktu · minat"]
    B --> C["Detail Meja<br/>rundown · patokan · peserta"]
    C --> D{"Grup privat,<br/>belum anggota?"}
    D -- ya --> E["Minta gabung Grup<br/>pesan perkenalan ke Owner"]
    E -- disetujui Owner --> F["Gabung Meja<br/>tercatat sebagai peserta"]
    D -- tidak --> F
    F --> G["Datang ke lokasi<br/>cari Patokan"]
    G --> H["Scan QR Host<br/>check-in, waktu mulai jalan"]
    H --> I["Ikut jam Meja<br/>boleh pulang duluan"]
    I --> J["Review Meja<br/>waktuku + 1 kalimat"]

    style H fill:#e3eefc,stroke:#2f6fde,stroke-width:2px
```

Grup publik langsung bisa digabung tanpa persetujuan. Jika 30 menit setelah jam mulai tidak ada yang check-in, Meja batal otomatis dan peserta diberi notifikasi.

## Alur per peran

Versi visual lengkap beserta mockup ada di Whiteboard [Semeja — Alur Aplikasi MVP](https://claude.ai/artifact/3DZahqwXqCjnkb8Cs8a96F).

**1. Onboarding**

1. Buka Semeja → Daftar (nama, username, tanggal lahir, pendidikan opsional).
2. Server cek usia; di bawah 18 tahun ditolak.
3. Pilih minimal 1 minat, isi bio opsional.
4. Topik awal dibuat dari minat → masuk tab Timer.

**2. Belajar solo**

1. Tab Timer → pilih atau edit topik.
2. Atur Pomodoro 25/5 atau durasi kustom → Mulai.
3. Selesai/berhenti → sesi tersimpan (sumber Solo).
4. Tab Profil → statistik per hari/minggu/bulan, per topik, Solo vs Meja.

**3. Owner membuat dan mengelola Grup**

1. Tab Grup → Buat Grup → isi nama, deskripsi, foto, pilih Publik/Privat.
2. Bagikan link undangan atau tambah anggota lewat username.
3. Grup privat: terima atau tolak permintaan gabung.
4. Beri izin "boleh buka Meja" ke anggota tertentu.
5. Kelola Rak (link + file) dan lihat leaderboard.

**4. Host menjalankan Meja**

1. Halaman Grup → + Buka Meja → isi form (lokasi dicari melalui Geoapify; Grup publik hanya tempat umum dari daftar putih).
2. Meja tampil di peta/daftar; anggota Grup mendapat notifikasi.
3. Sebelum Meja dimulai (dan sebelum jam mulai rencana), dari halaman Meja: lampirkan materi dari Rak, lalu siapkan konten tiap segmen Challenge: kartu Flashcard, soal Quiz, slide Presentasi, soal + jawaban Bedah soal, pemantik Diskusi. Semuanya bisa ditulis manual atau dibuat AI dari topik, lalu diedit.
4. Di lokasi: tampilkan QR check-in.
5. Tekan Mulai → "Lanjut ke [segmen berikutnya]" sesuai rundown (Jeda jika perlu; boleh lewati atau tambah segmen) → Lanjut di segmen terakhir atau Selesai. Di segmen Presentasi, Bedah soal, dan Diskusi, Host menekan Next/Prev (layar peserta ikut) dan, untuk Bedah soal, "Tampilkan jawaban" per soal. Pindah dari segmen Quiz menutup quiz dan menampilkan skor.
6. Isi catatan Host di Review Meja.
7. Jika batal: Batalkan Meja → peserta diberi notifikasi.

**5. Peserta menemukan dan ikut Meja**

1. Tab Peta → tampilan Peta atau Daftar → filter area, waktu, minat.
2. Pilih Meja → Detail Meja → Gabung Meja (Grup privat: minta gabung Grup dulu).
3. Datang ke lokasi, cari Patokan → scan QR Host → check-in.
4. Ikuti segmen yang sedang berjalan: buka materi dari Rak, balik kartu di segmen Flashcard, jawab soal di segmen Quiz lalu lihat skor saat segmen berganti, dan ikuti slide/soal/pemantik yang ditampilkan Host di Presentasi, Bedah soal, dan Diskusi. Boleh Pulang duluan.
5. Review Meja → lihat ringkasan, waktuku, dan hasil quiz; tulis 1 kalimat pemahaman.

**6. Keamanan & moderasi**

1. Pengguna menekan Blokir (profil, Meja) atau Laporkan (anggota, Meja, item Rak di dalam Grup).
2. Laporan masuk ke Owner Grup itu, bukan ke admin.
3. Owner meninjau → abaikan, hapus konten, atau bekukan pengguna 3 hari (tidak bisa gabung Meja, check-in, atau membuka Meja di Grup itu).
4. Owner/Host tetap bisa mengeluarkan anggota/peserta.
5. Owner tidak bisa dilaporkan; jika Owner/Grup bermasalah, anggota memblokir dan keluar dari Grup.

## Status Meja

```mermaid
stateDiagram-v2
    [*] --> terjadwal: Host buka Meja
    terjadwal --> berlangsung: Mulai (segmen pertama)
    terjadwal --> dibatalkan: Host batalkan / 30 mnt tanpa check-in
    berlangsung --> berlangsung: Lanjut ke segmen belajar berikutnya
    berlangsung --> istirahat: Lanjut ke segmen Istirahat
    istirahat --> berlangsung: Lanjut ke segmen berikutnya
    berlangsung --> jeda: Jeda
    jeda --> berlangsung: Lanjut
    berlangsung --> selesai: Lanjut di segmen terakhir / Selesai / otomatis
    istirahat --> selesai: Selesai / otomatis
    jeda --> selesai: Selesai / otomatis
    selesai --> [*]
    dibatalkan --> [*]
```

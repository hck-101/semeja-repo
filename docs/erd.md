# ERD

Profil, Grup, dan Meja adalah pusat data Semeja.

## Diagram

```mermaid
erDiagram
    profiles ||--o{ profile_minat : memilih
    minat ||--o{ profile_minat : dipilih
    profiles ||--o{ topics : punya
    profiles ||--o{ study_sessions : mencatat
    topics |o--o{ study_sessions : "sesi solo"
    meja |o--o{ study_sessions : "sesi Meja"

    profiles ||--o{ grup : "owner"
    grup ||--o{ grup_anggota : beranggota
    profiles ||--o{ grup_anggota : ikut
    grup ||--o{ grup_permintaan : menerima
    profiles ||--o{ grup_permintaan : mengirim
    grup ||--o{ rak_item : menyimpan
    profiles ||--o{ rak_item : mengunggah

    grup ||--o{ meja : membuka
    profiles ||--o{ meja : "host / co-host"
    tempat ||--o{ meja : lokasi
    meja ||--o{ meja_segmen : berisi
    meja ||--o{ meja_peserta : diikuti
    profiles ||--o{ meja_peserta : hadir
    meja_segmen ||--o{ flashcards : "segmen Flashcard"
    meja_segmen ||--o{ quiz_soal : "segmen Quiz"
    meja_segmen ||--o{ presentasi_slide : "segmen Presentasi"
    meja_segmen ||--o{ bedah_soal_item : "segmen Bedah soal"
    meja_segmen ||--o{ diskusi_pemantik : "segmen Diskusi"
    quiz_soal ||--o{ quiz_jawaban : dijawab
    profiles ||--o{ quiz_jawaban : menjawab
    meja ||--o{ meja_materi : melampirkan
    rak_item ||--o{ meja_materi : dipakai
    grup ||--o{ laporan : menerima
    grup ||--o{ grup_pembekuan : membekukan
    profiles ||--o{ grup_pembekuan : dibekukan

    profiles ||--o{ notifikasi : menerima
    profiles ||--o{ blokir : memblokir
    profiles ||--o{ laporan : melapor

    profiles {
        uuid id PK "= auth.users.id"
        text nama
        text username UK
        date tanggal_lahir
        text pendidikan
        text bio
    }
    minat {
        uuid id PK
        text nama UK
    }
    profile_minat {
        uuid profile_id PK,FK
        uuid minat_id PK,FK
    }
    topics {
        uuid id PK
        uuid profile_id FK
        text nama
        text warna
        int urutan
    }
    study_sessions {
        uuid id PK
        uuid profile_id FK
        sumber_sesi sumber
        uuid topic_id FK
        uuid meja_id FK
        timestamptz mulai_at
        timestamptz selesai_at
        int durasi_detik
    }
    grup {
        uuid id PK
        uuid owner_id FK
        text nama
        visibilitas_grup visibilitas
        text invite_code UK
    }
    grup_anggota {
        uuid grup_id PK,FK
        uuid profile_id PK,FK
        peran_grup peran
        bool boleh_buka_meja
    }
    grup_permintaan {
        uuid id PK
        uuid grup_id FK
        uuid profile_id FK
        text pesan
        status_permintaan status
    }
    rak_item {
        uuid id PK
        uuid grup_id FK
        uuid uploader_id FK
        jenis_rak jenis
        text url
        text storage_path
    }
    tempat {
        uuid id PK
        text external_place_id UK
        geography lokasi
        bool is_publik
        text kecamatan
        text kota_kabupaten
        text provinsi
        geography kecamatan_pusat
    }
    meja {
        uuid id PK
        uuid grup_id FK
        uuid host_id FK
        uuid cohost_id FK
        uuid tempat_id FK
        timestamptz mulai_rencana
        timestamptz selesai_rencana
        status_meja status
        timestamptz jam_mulai_at
        timestamptz istirahat_sejak
        int total_istirahat_detik
        uuid segmen_aktif_id FK
    }
    meja_segmen {
        uuid id PK
        uuid meja_id FK
        int urutan
        aktivitas_rundown aktivitas
        int durasi_rencana_menit
        status_segmen status
        timestamptz mulai_at
        timestamptz selesai_at
        int jeda_detik
        text topik
        sumber_konten sumber_konten
        int indeks_tampil
    }
    meja_peserta {
        uuid meja_id PK,FK
        uuid profile_id PK,FK
        timestamptz checkin_at
        int meja_detik_saat_checkin
        timestamptz pulang_at
        int durasi_detik
        text kalimat
    }
    flashcards {
        uuid id PK
        uuid segmen_id FK
        int urutan
        text depan
        text belakang
    }
    presentasi_slide {
        uuid id PK
        uuid segmen_id FK
        int urutan
        text judul
        jsonb poin
        text catatan_pembicara
    }
    bedah_soal_item {
        uuid id PK
        uuid segmen_id FK
        int urutan
        text soal
        text jawaban
        timestamptz dibuka_at
    }
    diskusi_pemantik {
        uuid id PK
        uuid segmen_id FK
        int urutan
        text teks
    }
    quiz_soal {
        uuid id PK
        uuid segmen_id FK
        int urutan
        text pertanyaan
        jsonb pilihan
        int jawaban_benar
        text pembahasan
    }
    quiz_jawaban {
        uuid soal_id PK,FK
        uuid profile_id PK,FK
        int pilihan
        bool benar
        timestamptz dijawab_at
    }
    meja_materi {
        uuid meja_id PK,FK
        uuid rak_item_id PK,FK
        int urutan
    }
    grup_pembekuan {
        uuid id PK
        uuid grup_id FK
        uuid profile_id FK
        timestamptz sampai
        uuid laporan_id FK
        uuid dibuat_oleh FK
        timestamptz dibatalkan_at
    }
    notifikasi {
        uuid id PK
        uuid profile_id FK
        text jenis
        jsonb data
        bool dibaca
    }
    blokir {
        uuid pemblokir_id PK,FK
        uuid diblokir_id PK,FK
    }
    laporan {
        uuid id PK
        uuid grup_id FK
        uuid pelapor_id FK
        target_laporan target_jenis
        uuid target_id
        status_laporan status
        uuid ditangani_oleh FK
    }
```

Diagram hanya menampilkan kolom kunci. Daftar kolom lengkap ada di tabel berikut.

## Kolom per tabel

Semua `id` bertipe `uuid` (default `gen_random_uuid()`), waktu bertipe `timestamptz`, dan setiap tabel punya `created_at`. Tabel dibuat lewat migrasi Sequelize (`semeja/db/migrations`) dan diakses lewat model Sequelize (ADR-0014). RLS **dinyalakan tanpa policy** di semua tabel untuk menutup akses langsung lewat anon key; aturan akses ditulis di API route. Kolom bertanda `?` boleh kosong.

| Tabel | Kolom | Catatan |
| --- | --- | --- |
| `profiles` | `id` PK = `auth.users.id`, `nama`, `username` UNIQUE, `tanggal_lahir` date, `pendidikan?`, `bio?` | Usia ≥ 18 dicek saat insert. Tidak ada kolom admin (ADR-0012) |
| `minat` | `id`, `nama` UNIQUE | Data awal: English, Matematika, UTBK, dll. |
| `profile_minat` | `profile_id` FK, `minat_id` FK | PK gabungan |
| `topics` | `id`, `profile_id` FK, `nama`, `warna`, `urutan` | Topik timer milik pengguna |
| `study_sessions` | `id`, `profile_id` FK, `sumber`, `topic_id?` FK, `meja_id?` FK, `mode?`, `durasi_rencana_menit?`, `mulai_at`, `selesai_at?`, `durasi_detik?` | Sumber statistik; baris Meja dibuat saat peserta selesai |
| `grup` | `id`, `owner_id` FK, `nama`, `deskripsi?`, `foto_path?`, `visibilitas`, `invite_code` UNIQUE | |
| `grup_anggota` | `grup_id` FK, `profile_id` FK, `peran`, `boleh_buka_meja` bool, `joined_at` | PK gabungan |
| `grup_permintaan` | `id`, `grup_id` FK, `profile_id` FK, `pesan`, `status`, `decided_at?` | Hanya Grup privat |
| `rak_item` | `id`, `grup_id` FK, `uploader_id` FK, `jenis`, `judul`, `url?`, `storage_path?`, `mime?`, `ukuran_byte?` | File maks. 10 MB |
| `tempat` | `id`, `external_place_id` UNIQUE, `nama`, `alamat`, `lokasi` geography(Point), `tipe_utama`, `is_publik` bool, `kecamatan`, `kota_kabupaten`, `provinsi`, `kecamatan_pusat` geography(Point) | Cache hasil Geoapify. `kota_kabupaten` dan `provinsi` boleh kosong jika metadata wilayah belum lengkap. |
| `meja` | `id`, `grup_id` FK, `host_id` FK, `cohost_id?` FK, `tempat_id` FK, `mapel`, `topik`, `mulai_rencana`, `selesai_rencana`, `patokan_teks?`, `patokan_foto_path?`, `suasana?`, `status`, `jam_mulai_at?`, `istirahat_sejak?`, `total_istirahat_detik` int, `segmen_aktif_id?` FK, `selesai_at?`, `alasan_batal?`, `catatan_host?`, `ringkasan_ai?`, `qr_secret` | Jam Meja berbasis timestamp |
| `meja_segmen` | `id`, `meja_id` FK, `urutan` int, `aktivitas`, `catatan?`, `durasi_rencana_menit` int, `status`, `mulai_at?`, `selesai_at?`, `jeda_detik` int, `topik?`, `sumber_konten?`, `indeks_tampil` int (default 0) | Rundown yang dijalankan; `indeks_tampil` = slide/soal/pemantik yang sedang ditampilkan Host; `selesai_rencana` Meja = `mulai_rencana` + jumlah `durasi_rencana_menit` |
| `meja_peserta` | `meja_id` FK, `profile_id` FK, `gabung_at`, `checkin_at?`, `meja_detik_saat_checkin?` int, `pulang_at?`, `durasi_detik?`, `kalimat?` | PK gabungan |
| `flashcards` | `id`, `segmen_id` FK, `urutan` int, `depan`, `belakang` | Segmen `flashcard`. Konten Challenge disimpan dengan cara hapus semua item segmen lalu insert ulang dalam satu transaksi, hanya selama konten belum terkunci (Meja belum mulai dan jam mulai rencana belum lewat) |
| `quiz_soal` | `id`, `segmen_id` FK, `urutan` int, `pertanyaan`, `pilihan` jsonb (2–4 teks), `jawaban_benar` int (indeks), `pembahasan?` | Segmen `quiz`. Aturan kunci sama dengan `flashcards`. `jawaban_benar` tidak dikirim ke peserta sebelum quiz ditutup |
| `presentasi_slide` | `id`, `segmen_id` FK, `urutan` int, `judul`, `poin` jsonb (1–6 teks), `catatan_pembicara?` | Segmen `presentasi`. `catatan_pembicara` hanya untuk Host |
| `bedah_soal_item` | `id`, `segmen_id` FK, `urutan` int, `soal`, `jawaban`, `dibuka_at?` | Segmen `bedah_soal`. `jawaban` dikirim ke peserta hanya jika `dibuka_at` terisi |
| `diskusi_pemantik` | `id`, `segmen_id` FK, `urutan` int, `teks` | Segmen `diskusi` |
| `quiz_jawaban` | `soal_id` FK, `profile_id` FK, `pilihan` int, `benar` bool, `dijawab_at` | PK gabungan (sekali jawab per soal). Hanya peserta yang sudah check-in, selama segmen `berjalan` |
| `meja_materi` | `meja_id` FK, `rak_item_id` FK, `urutan` int | PK gabungan. Item Rak harus dari Grup yang sama dengan Meja |
| `grup_pembekuan` | `id`, `grup_id` FK, `profile_id` FK, `sampai`, `laporan_id?` FK, `dibuat_oleh` FK, `dibatalkan_at?` | Aktif jika `sampai` > sekarang dan `dibatalkan_at` kosong. `sampai` = waktu dibekukan + 3 hari |
| `notifikasi` | `id`, `profile_id` FK, `jenis`, `data` jsonb, `dibaca` bool | |
| `blokir` | `pemblokir_id` FK, `diblokir_id` FK | PK gabungan |
| `laporan` | `id`, `grup_id` FK, `pelapor_id` FK, `target_jenis`, `target_id` uuid, `alasan`, `detail?`, `status`, `tindakan?`, `ditangani_oleh?` FK, `catatan_owner?` | Ditangani Owner `grup_id`. Target tidak boleh Owner Grup itu |

## Enum

- `sumber_sesi`: solo, meja
- `visibilitas_grup`: publik, privat
- `peran_grup`: owner, anggota
- `status_permintaan`: pending, diterima, ditolak
- `jenis_rak`: link, file
- `status_meja`: terjadwal, berlangsung, istirahat (segmen istirahat), jeda (istirahat mendadak), selesai, dibatalkan
- `status_segmen`: menunggu, berjalan, selesai, dilewati
- `aktivitas_rundown`: belajar_mandiri, istirahat, flashcard, quiz, presentasi, bedah_soal, diskusi (lima terakhir disebut Challenge)
- `sumber_konten`: manual, ai
- `target_laporan`: user, meja, rak_item
- `tindakan_laporan`: abaikan, hapus_konten, bekukan
- `status_laporan`: baru, ditinjau, selesai

## Rumus & view

**Rumus waktu Meja:** realisasi = (`selesai_at` atau sekarang) − `jam_mulai_at` − `total_istirahat_detik` − istirahat/jeda yang sedang berjalan. `total_istirahat_detik` mencakup segmen Istirahat dan semua jeda.

**Realita segmen:** (`selesai_at` atau sekarang) − `mulai_at` − `jeda_detik` − jeda yang sedang berjalan. Saat peserta check-in, server menyimpan nilai jam Meja saat itu ke `meja_detik_saat_checkin` (0 jika Meja belum dimulai). Waktu peserta = jam Meja saat pulang/selesai − `meja_detik_saat_checkin`, jadi istirahat sebelum peserta datang tidak ikut terpotong. Implementasinya ada di `src/contracts/clock.ts` (`detikMeja`, `detikPeserta`, `detikSegmen`, `terapkanAksi`).

**View `leaderboard_grup`:** jumlah `durasi_detik` dari `meja_peserta` yang Mejanya berstatus `selesai`, dikelompokkan per `grup_id`, `profile_id`, dan minggu (Senin WIB).

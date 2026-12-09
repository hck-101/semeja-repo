# API Contract

Kontrak ini melengkapi [daftar endpoint](api.md) dengan bentuk data persis untuk titik temu antar-developer. **Sumber kebenarannya adalah kode di [`src/contracts/`](../semeja/src/contracts/index.ts)**: skema Zod + tipe TypeScript yang di-import oleh frontend dan backend. Dokumen ini berisi contoh JSON supaya mudah dibaca.

## Aturan main

1. **Satu sumber.** Jangan menulis ulang tipe di komponen atau route handler. Import dari `@/contracts`.
2. **Validasi di dua sisi.** Route handler memanggil `Skema.safeParse(body)`; gagal → `400 VALIDATION_FAILED` dengan `fields`. Form di klien memakai skema yang sama (misal lewat `zodResolver`).
3. **Ubah kontrak lewat PR** yang direview developer pengguna kontrak itu (lihat kolom "Dipakai oleh"). Menambah field opsional aman; mengganti nama atau menghapus field wajib harus diumumkan ke tim.
4. **Penamaan:** JSON API memakai `camelCase`; kolom database memakai `snake_case`. Konversi dilakukan di route handler.
5. **Waktu** selalu ISO 8601 UTC (`2026-12-13T06:00:00.000Z`). Klien menampilkan WIB.
6. **Disepakati di rapat Hari 1**, sebelum semua mulai coding.

## Peta file kontrak

| File | Pemilik | Isi | Dipakai oleh |
| --- | --- | --- | --- |
| `common.ts` | Dev 5 | `Id`, `Timestamp`, `LatLng`, format `ok()`/`page()`, `ErrorCode`, `ERROR_STATUS` | Semua |
| `enums.ts` | Dev 5 | Enum yang sama dengan enum Postgres | Semua |
| `akun.ts` | Dev 1 | `ProfilRingkas`, `ProfilSaya`, `Topik`, `Sesi`, `Statistik` | Semua (`ProfilRingkas`) |
| `grup.ts` | Dev 2 | `GrupRingkas`, `GrupDetail`, `TemukanGrupQuery`, `GrupTemuan`, `KeanggotaanSaya` (+ `dibekukanSampai`), Rak, `RakItemRingkas`, `Leaderboard` | Dev 3, Dev 4 |
| `tempat.ts` | Dev 4 | `Tempat`, `AreaPrivat`, `LokasiMeja`, `SaranTempat`, `ResolvePlaceBody`, `TIPE_TEMPAT_UMUM` | Dev 3 |
| `meja.ts` | Dev 3 | `MejaRingkas`, `MejaDetail` (+ `materi`), `JamMeja`, `Segmen` (+ `jumlahKonten`), body Meja & segmen, `MejaRealtimeEvent`, `ReviewMeja` | Dev 1, Dev 2, Dev 4, Dev 5 |
| `challenge.ts` | Dev 5 (+ Dev 1, Dev 4) | Konten lima Challenge: `SimpanKontenBody`, `GenerateKontenBody`, `KontenSegmen`, `kontenTerkunci()`, `TampilanBody`, quiz (`JawabQuizBody`, `HasilQuiz`) | Dev 1, Dev 3, Dev 4, Dev 5 |
| `clock.ts` | Dev 3 | `detikMeja`, `detikPeserta`, `detikSegmen`, `segmenBerikutnya`, `terapkanAksi`, `AKSI_SAH` | Dev 1, Dev 3 |
| `discover.ts` | Dev 4 | Query dan respons peta/daftar | Dev 4 |
| `moderasi.ts` | Dev 2, Dev 4, Dev 5 | Notifikasi, blokir, laporan ke Owner, `TindakLaporanBody`, `Pembekuan`, AI (P2) | Semua |

Pasang dependensi `zod` di repo. Atur path alias `@/contracts` → `src/contracts` di `tsconfig.json`. Model Sequelize (`src/models`) tidak dikirim mentah ke klien: route handler mengubahnya ke bentuk kontrak ini.

## Format respons

```jsonc
// sukses
{ "data": { "id": "6f1c...", "nama": "English Club Jaksel" } }

// daftar berhalaman
{ "data": [ ... ], "nextCursor": "eyJpZCI6..." }

// error
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Data tidak valid",
    "fields": { "selesaiRencana": "INVALID_TIME_RANGE" }
  }
}
```

## Kode error

| Kode | HTTP | Kapan |
| --- | --- | --- |
| `VALIDATION_FAILED` | 400 | Body/query tidak lolos skema |
| `UNAUTHENTICATED` | 401 | Token tidak ada atau kedaluwarsa |
| `FORBIDDEN` | 403 | Tidak berhak (umum) |
| `NOT_FOUND` | 404 | Data tidak ada |
| `RATE_LIMITED` | 429 | Terlalu sering |
| `UNDER_AGE` | 422 | Usia < 18 saat daftar |
| `USERNAME_TAKEN` | 409 | Username sudah dipakai |
| `PROFILE_INCOMPLETE` | 403 | Sudah signUp tapi belum POST `/api/profile` |
| `SESSION_ALREADY_ACTIVE` / `SESSION_NOT_ACTIVE` | 409 | Mulai sesi solo saat masih ada yang aktif / stop sesi yang sudah selesai |
| `NOT_GROUP_MEMBER` / `NOT_GROUP_OWNER` | 403 | Aksi butuh keanggotaan / peran Owner |
| `ALREADY_MEMBER` / `REQUEST_ALREADY_PENDING` | 409 | Gabung ulang / minta ulang |
| `GROUP_IS_PRIVATE` | 403 | `/join` ke Grup privat (pakai `/requests`) |
| `INVALID_INVITE_CODE` | 404 | Kode undangan salah |
| `CANNOT_OPEN_MEJA` | 403 | Bukan Owner dan tidak punya izin buka Meja |
| `FILE_TOO_LARGE` / `FILE_TYPE_NOT_ALLOWED` | 422 | Upload Rak > 10 MB / tipe tidak diizinkan |
| `PLACE_NOT_PUBLIC` | 422 | Grup publik memilih tempat yang bukan tempat umum |
| `PLACE_NOT_FOUND` | 404 | Place ID tidak ditemukan Geoapify |
| `INVALID_TIME_RANGE` | 422 | Total durasi segmen > 12 jam. Dicek oleh skema body Meja, jadi klien menerimanya sebagai `400 VALIDATION_FAILED` dengan `fields.segmen = "INVALID_TIME_RANGE"`; status 422 hanya jika route melempar kode ini langsung |
| `NOT_MEJA_HOST` | 403 | Aksi khusus Host/co-host |
| `MEJA_NOT_EDITABLE` | 409 | Edit Meja yang sudah dimulai |
| `MEJA_CLOSED` | 409 | Aksi pada Meja selesai/dibatalkan |
| `MEJA_NOT_TODAY` | 409 | Check-in di luar hari Meja |
| `INVALID_CLOCK_TRANSITION` | 409 | Aksi jam tidak sah untuk status sekarang (lihat `AKSI_SAH`) |
| `INVALID_QR_TOKEN` | 422 | Token QR salah atau kedaluwarsa |
| `ALREADY_CHECKED_IN` / `NOT_CHECKED_IN` | 409 | Check-in ulang / pulang sebelum check-in |
| `BLOCKED` | 404 | Saling blokir; sengaja 404 supaya tidak bocor |
| `FROZEN_IN_GROUP` | 403 | Dibekukan Owner: tidak bisa gabung/check-in/buka Meja di Grup ini |
| `SEGMENT_TYPE_MISMATCH` | 422 | Endpoint flashcard ke segmen non-flashcard, atau quiz ke segmen non-quiz |
| `CONTENT_LOCKED` | 409 | Mengubah konten Challenge setelah Meja dimulai atau jam mulai rencana lewat |
| `CONTENT_NOT_OPEN` | 403 | Peserta membuka konten/menjawab quiz sebelum segmen mulai atau belum check-in |
| `SEGMENT_NOT_RUNNING` | 409 | Next/Prev atau buka jawaban saat segmen tidak sedang berjalan |
| `QUIZ_CLOSED` / `QUIZ_ALREADY_ANSWERED` | 409 | Menjawab setelah segmen selesai / menjawab soal yang sama dua kali |
| `CANNOT_REPORT_OWNER` | 422 | Melaporkan Owner Grup (tidak ada yang menangani, ADR-0012) |
| `AI_UNAVAILABLE` | 503 | Layanan AI gagal |
| `INTERNAL` | 500 | Error tak terduga |

## Objek bersama

### `ProfilRingkas` (dipakai di semua daftar orang)

```jsonc
{ "id": "a1b2...", "username": "rina", "nama": "Rina" }
```

Tidak pernah berisi tanggal lahir.

### `KeanggotaanSaya` (Dev 2 → Dev 3, Dev 4)

```jsonc
{ "isAnggota": true, "peran": "anggota", "bolehBukaMeja": false, "permintaanPending": false, "dibekukanSampai": null }
```

Tampilkan tombol **+ Buka Meja** hanya jika `bolehBukaMeja` = `true`. Jika `dibekukanSampai` terisi, sembunyikan tombol Gabung Meja dan tampilkan "Kamu dibekukan di Grup ini sampai …". Server tetap mengecek ulang.

### `LokasiMeja` (Dev 4 → Dev 3; server memilih bentuknya, ADR-0005)

Grup publik, atau anggota Grup privat:

```jsonc
{
  "tingkat": "persis",
  "tempat": {
    "id": "t-91...",
    "placeId": "5100...",
    "nama": "KCF Kemang",
    "alamat": "Jl. Kemang Raya No. 1, Jakarta Selatan",
    "lokasi": { "lat": -6.2615, "lng": 106.8106 },
    "tipeUtama": "catering.cafe",
    "isPublik": true,
    "kecamatan": "Mampang Prapatan"
  }
}
```

Non-anggota Grup privat:

```jsonc
{
  "tingkat": "area",
  "area": { "kecamatan": "Kebayoran Baru", "label": "Area Blok M", "pusat": { "lat": -6.2433, "lng": 106.7993 } }
}
```

Klien wajib menangani kedua bentuk (`switch (lokasi.tingkat)`).

### `JamMeja` (Dev 3 → semua layar Meja)

```jsonc
{
  "status": "istirahat",
  "jamMulaiAt": "2026-12-13T06:00:00.000Z",
  "istirahatSejak": "2026-12-13T06:50:00.000Z",
  "totalIstirahatDetik": 0,
  "selesaiAt": null,
  "segmenAktifId": "sg-2...",
  "serverNow": "2026-12-13T06:55:12.000Z"
}
```

`status` bisa `istirahat` (sedang di segmen Istirahat) atau `jeda` (Host menekan Jeda). Detik berjalan **tidak dikirim**. Klien menghitung `detikMeja(jam, nowTerkoreksi)` dari `clock.ts`, dengan `nowTerkoreksi = Date.now() + (serverNow − waktu HP saat respons diterima)`.

## Contoh endpoint titik temu

### 1. `POST /api/profile` (Dev 1)

```jsonc
// request
{
  "nama": "Rina",
  "username": "rina",
  "tanggalLahir": "2004-05-17",
  "bio": "Sedang mempersiapkan IELTS",
  "minatNama": ["Bahasa Inggris"]
}
// 201
{ "data": { "id": "a1b2...", "username": "rina", "nama": "Rina", "bio": "Sedang mempersiapkan IELTS", "pendidikan": null,
  "minat": [{ "id": "m-english-uuid", "nama": "Bahasa Inggris" }],
  "tanggalLahir": "2004-05-17", "grup": [] } }
// 422
{ "error": { "code": "UNDER_AGE", "message": "Semeja hanya untuk pengguna 18 tahun ke atas" } }
```

`POST /api/profile` memerlukan minimal satu minat. `PATCH /api/me` menerima `{ "minatNama": [] }` untuk mengosongkan minat pengguna. Kedua endpoint tetap menerima `minatIds` sebagai alternatif. Nama di luar daftar akan dibuat saat profil disimpan dan nama yang sama digunakan kembali tanpa membedakan huruf besar dan kecil.

### 2. `POST /api/places/resolve` (Dev 4 → dipakai form Buka Meja Dev 3)

```jsonc
// request
{ "placeId": "5100...", "sessionToken": "opsional" }
// 200
{ "data": { "id": "t-91...", "placeId": "5100...", "nama": "KCF Kemang", "alamat": "Jl. Kemang Raya No. 1, Jakarta Selatan",
  "lokasi": { "lat": -6.2615, "lng": 106.8106 }, "tipeUtama": "catering.cafe", "isPublik": true, "kecamatan": "Mampang Prapatan" } }
```

`GET /api/places/autocomplete` menerima `q` (minimal 2 karakter), `lat` dan `lng` opsional berpasangan, serta `umum=1` dari pemilih lokasi Grup publik. `umum=1` mencari titik tempat di Geoapify dan membatasi hasil dari cache ke tempat umum. Kategori setiap pilihan diperiksa kembali saat detail tempat dimuat. `sessionToken` opsional dan tidak memengaruhi penagihan Geoapify. Hasil dibatasi ke Indonesia.

```jsonc
// GET /api/places/autocomplete?q=kcf
{ "data": { "sumber": "geoapify", "saran": [ { "placeId": "5100...", "judul": "KCF Kemang", "subjudul": "Jl. Kemang Raya No. 1, Jakarta Selatan" } ] } }
```

**Kuota Geoapify.** Paket gratis memberi 3.000 kredit/hari; setiap panggilan yang dipakai Semeja (autocomplete, place details, geocode, reverse) berbiaya 1 kredit. Geoapify tidak memberi tahu sisa kredit, jadi server menghitung sendiri di tabel `geoapify_pemakaian` (per hari UTC):

| Pemakaian hari ini | Perilaku |
| --- | --- |
| < 2.700 (90%) | Normal |
| ≥ 2.700 | Autocomplete tidak memanggil Geoapify; `sumber: "cache"` dan saran dicari dari tabel `tempat` (memilihnya 0 kredit). Juga berlaku jika Geoapify menjawab 429 |
| ≥ 3.000 | `POST /api/places/resolve` untuk tempat yang belum tersimpan menjawab 429 `RATE_LIMITED`; tempat tersimpan tetap bisa dipilih |

Log server mencatat saat pemakaian melewati 80%, 90%, dan 100%. Cek pemakaian lewat Supabase SQL Editor:

```sql
select tanggal, jenis, jumlah from geoapify_pemakaian order by tanggal desc, jenis;
```
`POST /api/places/resolve` menggunakan `placeId` dari hasil autocomplete dan memeriksa cache berdasarkan `external_place_id`. Detail tempat baru menyimpan koordinat pusat kecamatan serta kota/kabupaten dan provinsi yang dapat dikenali dari metadata penyedia atau komponen alamatnya. Tempat dalam cache dengan wilayah yang belum lengkap dicoba dilengkapi saat dipilih lagi. Jika penyedia tidak tersedia, tempat masih dapat dipilih dari cache.

Tanpa rundown, klien mengirim satu segmen `{ "aktivitas": "belajar_mandiri", "durasiRencanaMenit": <durasi pilihan Host> }`.

Form Buka Meja di Grup publik menolak pilihan dengan `isPublik: false` setelah detail lokasi dimuat. Grup privat dapat memilih tempat umum maupun alamat lain yang berhasil dimuat.

### 3. `POST /api/groups/:id/meja` (Dev 3)

```jsonc
// request
{
  "mapel": "Bahasa Inggris",
  "topik": "Speaking practice: job interview",
  "mulaiRencana": "2026-12-13T06:00:00.000Z",
  "tempatId": "t-91...",
  "patokanTeks": "Meja panjang dekat jendela, lt. 2",
  "suasana": "Diskusi aktif",
  "cohostId": "b7c8...",
  "segmen": [
    { "aktivitas": "diskusi", "durasiRencanaMenit": 30, "catatan": "Perkenalan" },
    { "aktivitas": "istirahat", "durasiRencanaMenit": 10, "catatan": null },
    { "aktivitas": "flashcard", "durasiRencanaMenit": 20, "catatan": null },
    { "aktivitas": "bedah_soal", "durasiRencanaMenit": 40, "catatan": "Soal IELTS speaking part 2" }
  ]
}
// 201 → MejaDetail, dengan selesaiRencana = 13.00 + 100 menit = 14.40 WIB
// 403 CANNOT_OPEN_MEJA · 422 PLACE_NOT_PUBLIC · 400 VALIDATION_FAILED (fields.segmen = INVALID_TIME_RANGE)
```

### 4. `GET /api/meja/:id` (Dev 3 → dibuka dari peta/daftar Dev 4 dan halaman Grup Dev 2)

```jsonc
{ "data": {
  "id": "mj-55...",
  "grup": { "id": "g-12...", "nama": "English Club Jaksel", "visibilitas": "publik" },
  "mapel": "Bahasa Inggris", "topik": "Speaking practice: job interview",
  "mulaiRencana": "2026-12-13T06:00:00.000Z", "selesaiRencana": "2026-12-13T07:40:00.000Z",
  "status": "terjadwal", "aktivitasSekarang": null, "jumlahGabung": 6, "jumlahHadir": 0, "aktifTerakhirAt": null,
  "lokasi": { "tingkat": "persis", "tempat": { "...": "lihat LokasiMeja" } },
  "host": { "id": "a1b2...", "username": "rina", "nama": "Rina" },
  "cohost": null,
  "patokanTeks": "Meja panjang dekat jendela, lt. 2", "patokanFotoUrl": null, "suasana": "Diskusi aktif",
  "segmen": [
    { "id": "sg-1...", "urutan": 1, "aktivitas": "diskusi", "catatan": "Perkenalan", "durasiRencanaMenit": 30,
      "mulaiRencana": "2026-12-13T06:00:00.000Z", "status": "menunggu", "mulaiAt": null, "selesaiAt": null, "jedaDetik": 0, "topik": null, "jumlahKonten": 0, "sumberKonten": null, "indeksTampil": 0 },
    { "id": "sg-3...", "urutan": 3, "aktivitas": "flashcard", "catatan": null, "durasiRencanaMenit": 20,
      "mulaiRencana": "2026-12-13T06:40:00.000Z", "status": "menunggu", "mulaiAt": null, "selesaiAt": null, "jedaDetik": 0, "topik": "Vocabulary for describing places", "jumlahKonten": 15, "sumberKonten": "ai", "indeksTampil": 0 }
  ],
  "materi": [
    { "id": "rk-7...", "jenis": "file", "judul": "IELTS Speaking Part 2 cue cards", "url": null,
      "fileUrl": "https://...supabase.co/storage/v1/object/sign/...", "mime": "application/pdf" }
  ],
  "jam": { "status": "terjadwal", "jamMulaiAt": null, "istirahatSejak": null, "totalIstirahatDetik": 0, "selesaiAt": null, "segmenAktifId": null, "serverNow": "2026-12-12T10:00:00.000Z" },
  "saya": { "isHost": false, "isCohost": false, "sudahGabung": true, "checkinAt": null, "pulangAt": null, "mejaDetikSaatCheckin": null },
  "keanggotaan": { "isAnggota": true, "peran": "anggota", "bolehBukaMeja": false, "permintaanPending": false, "dibekukanSampai": null },
  "peserta": [ { "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" }, "checkinAt": null, "pulangAt": null } ]
} }
```

Jika `lokasi.tingkat` = `"area"`, server mengirim `patokanTeks` dan `patokanFotoUrl` = `null`. `peserta` = `null` jika saya bukan peserta. `materi` = `[]` untuk non-anggota Grup. Segmen Flashcard/Quiz dengan `jumlahKonten` = 0 ditampilkan dengan peringatan "Belum ada kartu/soal" di layar Host.

### 5. `GET /api/meja/:id/qr` dan `POST /api/meja/:id/checkin` (Dev 3)

```jsonc
// GET qr (Host/co-host) → isi QR adalah string token
{ "data": { "token": "mj55.29491023.b64hmac", "berlakuSampai": "2026-12-13T06:21:00.000Z" } }

// POST checkin (peserta, setelah scan)
{ "token": "mj55.29491023.b64hmac" }
// 200
{ "data": {
  "saya": { "isHost": false, "isCohost": false, "sudahGabung": true, "checkinAt": "2026-12-13T06:20:14.000Z", "pulangAt": null, "mejaDetikSaatCheckin": 1214 },
  "jam": { "status": "berlangsung", "jamMulaiAt": "2026-12-13T06:00:00.000Z", "istirahatSejak": null, "totalIstirahatDetik": 0, "selesaiAt": null, "segmenAktifId": "sg-1...", "serverNow": "2026-12-13T06:20:14.000Z" }
} }
// 422 INVALID_QR_TOKEN · 409 MEJA_NOT_TODAY · 409 ALREADY_CHECKED_IN · 403 FROZEN_IN_GROUP · 403 NOT_GROUP_MEMBER (Grup privat, belum anggota)
```

Halaman Host meminta token baru setiap ±50 detik (sebelum `berlakuSampai`).

Host tercatat sebagai peserta saat membuat Meja. Pada aksi `mulai`, pengguna yang memulai Meja (Host atau co-host) otomatis check-in. Pengelola lain yang datang belakangan dapat mengirim `{ "mode": "mandiri" }` ke endpoint check-in saat Meja berjalan. Check-in pengelola memakai aturan izin yang sama dengan peserta dan waktunya disimpan ke statistik ketika mengakhiri kehadiran atau Meja selesai.

Untuk ikut menjawab Kuis, Host/co-host mengambil soal melalui `GET /api/segmen/:segmenId/konten?mode=peserta`. Mode peserta mengikuti aturan check-in dan penyaringan jawaban yang berlaku untuk seluruh peserta.

### 6. `POST /api/meja/:id/clock` dan segmen (Dev 3)

```jsonc
// request: tombol "Lanjut ke bedah soal"
{ "aksi": "berikutnya" }
// 200
{ "data": {
  "jam": { "status": "berlangsung", "jamMulaiAt": "2026-12-13T06:00:00.000Z", "istirahatSejak": null,
           "totalIstirahatDetik": 600, "selesaiAt": null, "segmenAktifId": "sg-4...", "serverNow": "2026-12-13T07:02:00.000Z" },
  "segmen": [ { "id": "sg-3...", "aktivitas": "flashcard", "status": "selesai", "...": "..." },
              { "id": "sg-4...", "aktivitas": "bedah_soal", "status": "berjalan", "...": "..." } ]
} }
// 409 INVALID_CLOCK_TRANSITION (misal "lanjut" saat status berlangsung)

// POST /api/meja/:id/segmen  → tambah satu segmen di akhir
{ "aktivitas": "diskusi", "durasiRencanaMenit": 15, "catatan": "Diskusi lanjutan" }

// POST /api/meja/:id/segmen/sg-4.../lewati  → 200 { "data": { "segmen": [ ... ] } }
```

| Status Meja | Aksi sah |
| --- | --- |
| `terjadwal` | `mulai` |
| `berlangsung` | `berikutnya`, `jeda`, `selesai` |
| `istirahat` (segmen Istirahat) | `berikutnya`, `selesai` |
| `jeda` | `lanjut`, `selesai` |

`berikutnya` di segmen terakhir = Meja selesai. Tombol di layar Host berbunyi "Lanjut ke [aktivitas segmen berikutnya]" atau "Selesaikan Meja" jika tidak ada segmen lagi. Status baru dihitung dengan `terapkanAksi()`.

### 7. `POST /api/meja/:id/leave` (Dev 3 → statistik Dev 1)

```jsonc
// 200
{ "data": { "durasiDetik": 3600, "sesiId": "s-77..." } }
```

Server juga membuat baris `study_sessions` dengan `sumber: "meja"`, sehingga otomatis muncul di `GET /api/stats` (Dev 1). Saat Meja selesai otomatis, `pg_cron` melakukan hal yang sama untuk peserta yang belum pulang.

### 8. `GET /api/discover/map` (Dev 4)

```
GET /api/discover/map?swLat=-6.30&swLng=106.75&neLat=-6.20&neLng=106.86&waktu=hari_ini&minatTeks=kalkulus&area=Kebayoran%20Baru
GET /api/discover/map?waktu=hari_ini&minatTeks=kalkulus&area=Jakarta%20Selatan
```

```jsonc
{ "data": {
  "titik": [
    { "tempatId": "t-91...", "nama": "KCF Kemang", "lokasi": { "lat": -6.2615, "lng": 106.8106 },
      "meja": [ { "id": "mj-55...", "...": "MejaRingkas" } ] }
  ],
  "area": [
    { "kecamatan": "Kebayoran Baru", "label": "Area Blok M", "pusat": { "lat": -6.2433, "lng": 106.7993 },
      "jumlahMeja": 3, "meja": [ { "id": "mj-60...", "lokasi": { "tingkat": "area", "area": { "...": "..." } } } ] }
  ]
} }
```

Aturan yang dipakai server:

- Perlu login. Kirim keempat batas layar yang valid (`swLat < neLat`, `swLng < neLng`) untuk menjelajah peta. Jika pencarian mengirim `minatTeks`, `area`, atau keduanya, keempat batas boleh dikosongkan agar semua lokasi yang cocok dapat ditemukan. Maksimal 20 ID minat per permintaan.
- Meja berstatus `selesai` dan `dibatalkan` tidak pernah ikut. `waktu=sekarang` hanya Meja yang jamnya hidup; `hari_ini` memakai batas hari WIB; `minggu_ini` berarti **7 hari ke depan** (beda dari leaderboard yang memakai minggu kalender).
- Alamat persis hanya ikut jika Grup publik, saya anggota Grup, atau saya sudah bergabung di Meja itu. Selain itu kolomnya dikosongkan di SQL dan Meja masuk ke `area[]` (ADR-0005). `label` dibentuk sebagai `"Area <kecamatan>"`.
- Meja disaring jika saya saling blokir dengan Host, co-host, atau peserta mana pun.
- `minatTeks` bersifat opsional. Setelah spasi di awal dan akhir dibuang, nilainya harus 1–120 karakter. Kata kunci dicocokkan sebagai bagian teks di `mapel` atau `topik` tanpa membedakan huruf besar dan kecil.
- `minat` menerima daftar UUID minat yang dipisahkan koma. Jika dikirim bersama `minatTeks`, Meja harus memenuhi kedua filter.
- Batas layar diterapkan pada titik yang benar-benar ditampilkan: lokasi tempat untuk `titik[]`, pusat kecamatan untuk `area[]`.
- `area` mencocokkan nama kecamatan, kota/kabupaten, atau provinsi tanpa membedakan huruf besar dan kecil. Pencarian `Jakarta Selatan` mencakup semua kecamatan di kota itu, sedangkan `DKI Jakarta` mencakup semua kota/kabupaten di provinsi itu. Jika `area` dan `minatTeks` diisi bersama, Meja harus memenuhi keduanya.

### 9. `GET /api/discover/list` (Dev 4)

```
GET /api/discover/list?lat=-6.26&lng=106.81&waktu=hari_ini&minatTeks=kalkulus
```

```jsonc
{ "data": [
  { "grup": { "id": "g-12...", "nama": "English Club Jaksel", "fotoUrl": null, "visibilitas": "publik", "jumlahAnggota": 48 },
    "meja": [ { "id": "mj-55...", "...": "MejaRingkas", "jarakMeter": 1200, "jarakPerkiraan": false } ] },
  { "grup": { "id": "g-30...", "nama": "Belajar UTBK Bareng", "fotoUrl": null, "visibilitas": "privat", "jumlahAnggota": 12 },
    "meja": [ { "id": "mj-60...", "...": "MejaRingkas", "jarakMeter": 2000, "jarakPerkiraan": true } ] }
], "nextCursor": null }
```

`jarakPerkiraan: true` → tampilkan "±2 km" (dihitung dari pusat kecamatan).

- Isi minimal salah satu dari `area` (nama kecamatan, kota/kabupaten, atau provinsi), `minatTeks`, atau pasangan `lat`+`lng`.
- Dengan `lat`+`lng`: Grup diurutkan dari Meja terdekatnya, Meja di dalam Grup dari yang terdekat. Tanpa lokasi: `jarakMeter: null` dan urutan mengikuti `mulaiRencana`.
- Satu halaman = 10 Grup utuh (Meja satu Grup tidak terbelah). `cursor` diambil apa adanya dari `nextCursor`.
- `minatTeks` dan `minat` memakai aturan yang sama seperti pada Peta.
- `area` hanya mencocokkan tiga komponen administratif tersebut. Pengguna yang belum punya akses ke lokasi persis Meja privat menerima area kecamatan (ADR-0005).

### 10. `GET /api/groups/:id/leaderboard?range=week` (Dev 2)

```jsonc
{ "data": {
  "range": "week",
  "mulai": "2026-12-06T17:00:00.000Z",
  "baris": [
    { "peringkat": 1, "profil": { "id": "a1b2...", "username": "rina", "nama": "Rina" }, "detik": 22800, "jumlahMeja": 4, "isSaya": false },
    { "peringkat": 3, "profil": { "id": "e5f6...", "username": "kamu", "nama": "Kamu" }, "detik": 14400, "jumlahMeja": 2, "isSaya": true }
  ]
} }
```

`mulai` = Senin 00:00 WIB dalam UTC.


### 10b. `GET /api/groups?discover=1&q=` — Temukan Grup (Dev 2)

```
GET /api/groups?discover=1&q=matematika
```

```jsonc
{ "data": [
  { "id": "g-40...", "nama": "Teman Matematika", "fotoUrl": null, "visibilitas": "publik", "jumlahAnggota": 18,
    "deskripsi": "Latihan soal dan diskusi konsep bareng.",
    "owner": { "id": "b2c3...", "username": "budi", "nama": "Budi Aditya" },
    "permintaanPending": false },
  { "id": "g-30...", "nama": "Matematika UTBK", "fotoUrl": null, "visibilitas": "privat", "jumlahAnggota": 6,
    "deskripsi": null,
    "owner": { "id": "c3d4...", "username": "sari", "nama": "Sari Maharani" },
    "permintaanPending": true }
] }
```

Skema: `TemukanGrupQuery` dan `GrupTemuan` (= `GrupRingkas` + `deskripsi`, `owner`, `permintaanPending`) di `grup.ts`.

- Perlu login. `q` opsional, maks. 60 karakter, dicocokkan sebagai potongan nama Grup tanpa peka huruf besar/kecil; string kosong = tanpa pencarian. `q` terlalu panjang → 400 `VALIDATION_FAILED`.
- Isinya Grup publik **dan** privat yang belum saya ikuti. Grup privat ikut supaya bisa dibuka lalu diminta gabung; tidak ada alamat Meja di respons ini.
- Grup yang Owner-nya saling blokir dengan saya tidak ikut.
- Urutan: anggota terbanyak lebih dulu, lalu yang terbaru dibuat. Maks. 30 Grup (`MAKS_GRUP_TEMUAN`), belum berhalaman.
- `permintaanPending: true` → saya sudah minta gabung dan masih menunggu Owner.
- `GET /api/groups` tanpa `mine=1` atau `discover=1` → 400 `VALIDATION_FAILED`.

### 10c. `POST /api/groups/invite-preview` (Dev 2)

```jsonc
// Memerlukan sesi login dan profil lengkap
{ "code": "ABCD2345" }
{ "data": { "id": "g-12...", "nama": "Klub Fisika", "visibilitas": "privat", "isAnggota": false } }
```

Kode yang tidak ditemukan menghasilkan `404 INVALID_INVITE_CODE`. Pengguna bergabung setelah mengonfirmasi undangan melalui `POST /api/groups/join-by-code`.

### Liga Mingguan (Dev 1, P2)

`GET /api/liga` membaca Liga minggu berjalan. `POST /api/liga` tanpa body mendaftarkan profil yang login ke Liga minggu berjalan dan mengembalikan respons yang sama. Permintaan gabung berulang mengembalikan tempat yang sudah dimiliki. Kedua endpoint memerlukan sesi dan profil lengkap.

Respons `LigaMingguan` memuat `mulaiAt`, `berakhirAt`, `diukurAt`, dan `kelompok`. Sebelum gabung, `kelompok` bernilai `null`. Setelah gabung, respons memuat tingkat, jumlah peserta dan zona perpindahan, serta peringkat kelompok sendiri. Setiap baris membawa profil ringkas, total detik, dan `bertambahSampai` bila Timer Solo masih berjalan. Profil yang saling terblokir disembunyikan dengan posisi peringkat tetap.

- Minggu berganti Senin pukul 00.00 WIB. Peserta memilih gabung setiap minggu. Tingkat Liga adalah Perunggu (1), Perak (2), dan Emas (3). Peserta baru mulai dari Perunggu.
- Satu kelompok menampung hingga 20 peserta. Lima teratas naik dan lima terbawah turun saat kapasitas penuh. Pada kelompok yang belum penuh, kuota masing-masing zona adalah seperempat jumlah peserta, dibulatkan ke bawah. Perunggu adalah tingkat terendah dan Emas adalah tingkat tertinggi. Jika waktu sama, peserta yang gabung lebih dulu berada di atas.
- Timer Solo dihitung selama irisan sesi dengan minggu itu, sampai batas durasi yang disetel. Durasi Meja ditambahkan saat waktu belajar tersimpan ketika peserta pulang atau Meja ditutup. Klien menampilkan detik Timer aktif berdasarkan waktu pengukuran dan memuat ulang papan peringkat berkala.
- Saat peserta mendaftar lagi, hasil terakhir kelompok lamanya ditetapkan sekali. Tingkat peserta mengikuti hasil tersebut walaupun ia melewatkan satu minggu.

### 11. Konten Challenge (Dev 5, Dev 1, Dev 4)

Satu bentuk untuk kelima Challenge: `SimpanKontenBody` dan `KontenSegmen`, dibedakan oleh `aktivitas` (ADR-0015).

Saat membuat draf Flashcard, Quiz, dan Bedah Soal dari topik, server mengambil topik Meja dan fokus segmen yang tersimpan. Draf ditulis dalam bahasa Indonesia. Mode jawab Bedah Soal tetap memakai soal yang ditulis Host.

Saat membuat draf Presentasi, server memakai mata pelajaran dan topik Meja yang tersimpan. Judul, poin, dan catatan pembicara mengikuti bahasa topik Meja. Bahasa mata pelajaran menjadi acuan jika topik ambigu, lalu bahasa Indonesia menjadi pilihan jika keduanya ambigu. Kolom `topik` tetap diterima pada permintaan Presentasi untuk kompatibilitas.

```jsonc
// POST /api/segmen/sg-6.../konten/generate   (P1) → DRAF, belum disimpan
{ "aktivitas": "presentasi", "jumlahSlide": 4 }
{ "data": { "draf": { "aktivitas": "presentasi", "sumber": "ai", "slide": [
  { "judul": "Struktur jawaban", "poin": ["Present: peran sekarang", "Past: pengalaman relevan", "Future: kenapa posisi ini"], "catatanPembicara": null }
] } } }

// PUT /api/segmen/sg-6.../konten   (simpan draf yang sudah diedit, atau tulisan manual)
{ "aktivitas": "presentasi", "sumber": "ai", "slide": [
  { "judul": "Struktur jawaban", "poin": ["Present", "Past", "Future"], "catatanPembicara": "Beri contoh jawaban 1 menit" } ] }
// 200 → KontenSegmen · 409 CONTENT_LOCKED jika Meja sudah mulai atau jam mulai rencana lewat

// Bedah soal, cara 2: Host menulis soal, AI menulis jawabannya
{ "aktivitas": "bedah_soal", "cara": { "mode": "jawab", "soal": ["Describe a place you visited recently. You should say: ..."] } }
// Bedah soal, cara 3: Host hanya mengetik topik
{ "aktivitas": "bedah_soal", "cara": { "mode": "topik", "topik": "IELTS speaking part 2: describing a person", "jumlah": 2 } }
// Bedah soal, cara 1 (semua manual): langsung PUT
{ "aktivitas": "bedah_soal", "sumber": "manual", "item": [ { "soal": "...", "jawaban": "..." } ] }

// Diskusi
{ "aktivitas": "diskusi", "topik": "Remote work vs office", "jumlah": 5 }
// → draf { "aktivitas": "diskusi", "sumber": "ai", "pemantik": [ { "teks": "Apa satu hal yang hilang saat bekerja dari rumah?" } ] }
```

**Yang dilihat peserta** (`GET /api/segmen/:segmenId/konten`, hanya saat segmen berjalan/selesai):

| Aktivitas | Disaring dari peserta |
| --- | --- |
| Flashcard | — (semua kartu terlihat) |
| Quiz | `jawabanBenar` dan `pembahasan` sampai quiz ditutup (bentuk `SoalQuizPeserta`) |
| Presentasi | `catatanPembicara` |
| Bedah soal | `jawaban` = `null` untuk soal yang belum dibuka (`dibuka: false`) |
| Diskusi | — |

Presentasi, Bedah soal, dan Diskusi punya `indeksTampil`. Host memanggil `POST /api/segmen/:segmenId/tampilan` dengan `{ "indeks": 2 }`; server menyimpannya di `meja_segmen.indeks_tampil` lalu menyiarkan event `tampilan`, sehingga semua layar peserta pindah. Peserta yang baru membuka halaman mengambil `indeksTampil` terbaru lewat GET.

Batas edit dihitung dengan `kontenTerkunci(meja, now)` dari `challenge.ts`: terkunci jika status Meja bukan `terjadwal` atau `now >= mulaiRencana`.

**Bedah soal & Diskusi (Dev 4).** Skema ada di `src/contracts/bedah-diskusi.ts`: `SimpanBedahSoalBody` dan `SimpanDiskusiBody` menjadi anggota union `SimpanKontenBody`; `KontenBedahSoal` dan `KontenDiskusi` menjadi bagian khusus aktivitas di `KontenSegmen`. Endpoint konten bersama memanggil fungsi di `src/lib/bedah-diskusi.ts`:

| Fungsi | Dipakai di | Catatan |
| --- | --- | --- |
| `ambilBedahSoal(segmenId, "host" \| "peserta")` | GET konten | Untuk `"peserta"`, `jawaban` soal yang belum dibuka sudah `null` dari SQL |
| `gantiBedahSoal(segmenId, item, transaction)` | PUT konten | Hapus lalu isi ulang; semua soal kembali tertutup |
| `ambilPemantik(segmenId)` / `gantiPemantik(segmenId, pemantik, transaction)` | GET / PUT konten | Diskusi tidak punya isi rahasia |

Cek Host, aktivitas segmen, dan `kontenTerkunci()` tetap dilakukan endpoint konten sebelum memanggil fungsi `ganti*`.

```jsonc
// POST /api/segmen/sg-7.../bedah-soal/bs-1.../buka   (Host/co-host, segmen sedang berjalan)
{ "data": { "id": "bs-1...", "urutan": 1, "soal": "...", "jawaban": "...", "dibuka": true } }
// lalu event "jawaban_dibuka" ke meja:<id> · 404 NOT_FOUND · 403 NOT_MEJA_HOST · 409 SEGMENT_NOT_RUNNING
```

Membuka soal yang sudah terbuka tetap 200 dan menyiarkan event lagi, jadi peserta yang tertinggal event pertama ikut melihat jawabannya.

### 12. Quiz saat berjalan (Dev 5)

```jsonc
// POST /api/segmen/sg-5.../quiz/jawab
{ "soalId": "q-1...", "pilihan": 1 }
{ "data": { "terjawab": 1, "total": 5 } }      // sengaja tidak memberi tahu benar/salah

// GET /api/segmen/sg-5.../quiz/hasil   setelah Host pindah segmen
{ "data": { "segmenId": "sg-5...", "totalSoal": 5, "ditutupAt": "2026-12-13T07:05:00.000Z",
  "skor": [ { "peringkat": 1, "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" }, "benar": 5, "isSaya": false },
            { "peringkat": 2, "profil": { "id": "e5f6...", "username": "kamu", "nama": "Kamu" }, "benar": 4, "isSaya": true } ],
  "soal": [ { "id": "q-1...", "urutan": 1, "pertanyaan": "...", "pilihan": ["..."], "jawabanBenar": 1,
              "pembahasan": "...", "jawabanSaya": 1 } ] } }
```

Hanya peserta yang sudah check-in yang muncul di skor. Soal yang tidak dijawab dihitung salah. Skor quiz tidak masuk leaderboard Grup. `ditutupAt` berisi waktu selesai segmen, atau `null` jika segmen dilewati sebelum berjalan.

### 13. Laporan & pembekuan (Dev 5 kirim, Dev 2 tangani)

```jsonc
// POST /api/reports   (anggota Grup)
{ "grupId": "g-12...", "targetJenis": "user", "targetId": "c3d4...", "alasan": "pelecehan", "detail": "Komentar tidak pantas saat Meja Sabtu" }
// 201 → notifikasi "laporan_baru" ke Owner · 422 CANNOT_REPORT_OWNER jika target = Owner

// POST /api/groups/g-12.../reports/lp-9.../action   (hanya Owner)
{ "aksi": "bekukan", "catatan": "Peringatan pertama" }
// 200 → laporan dan semua laporan terbuka terhadap anggota yang sama di Grup ini menjadi "selesai"; Pembekuan dibuat:
{ "data": { "id": "bk-1...", "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" },
  "sampai": "2026-12-16T05:00:00.000Z", "laporanId": "lp-9...", "dibuatAt": "2026-12-13T05:00:00.000Z" } }
```

Laporan tersimpan untuk Owner Grup. Notifikasi `laporan_baru` membuka panel Laporan & pembekuan Grup, dengan aturan penerima di bagian Notifikasi.

Aksi `bekukan` menutup laporan yang dipilih dan semua laporan terbuka bertarget `user` terhadap anggota tersebut di Grup yang sama. Laporan yang ditutup tetap tersedia di riwayat `selesai`.

Pengguna yang dibekukan tetap anggota dan bisa melihat Grup serta Rak, tapi `POST /api/meja/:id/join`, `/checkin`, dan `POST /api/groups/:id/meja` di Grup itu menjawab 403 `FROZEN_IN_GROUP` sampai waktu `sampai`. Ia juga dikeluarkan dari Meja Grup itu yang masih terjadwal. Pembekuan berakhir otomatis (tidak perlu cron: cukup cek `sampai > now()`). Pembekuan dicek per (Grup, pengguna), bukan dari keanggotaan, jadi keluar dari Grup lalu masuk lagi lewat Meja Grup publik tidak menghapusnya.

### 14. Notifikasi (Dev 4 menyediakan, semua dev mengirim)

Tabel `notifikasi` menyimpan `jenis` + `data` (jsonb). Server menyusun `judul`, `isi`, dan `tautan` dari `data` saat dibaca, jadi pengirim tidak menulis teks sendiri. Bentuk `data` per jenis ada di `DataNotifikasi` (`moderasi.ts`).

```jsonc
// GET /api/notifications   (cursor dari nextCursor sebelumnya)
{ "data": [
  { "id": "nt-1...", "jenis": "meja_baru", "judul": "Speaking practice dibuka",
    "isi": "English Club Jaksel · Sabtu, 12 Desember pukul 13.00", "tautan": "/meja/mj-55...",
    "dibaca": false, "dibuatAt": "2026-12-11T09:00:00.000Z" }
], "nextCursor": "eyJ0Ijoi..." }

// GET /api/notifications/unread
{ "data": { "jumlah": 3 } }

// PATCH /api/notifications/read
{ "ids": ["nt-1..."] }
{ "data": { "diperbarui": 1 } }
```

**Cara mengirim dari route lain.** Panggil `kirimNotifikasi()` dari `@/lib/notifikasi` di dalam transaksi route pemicu, setelah perubahan utamanya berhasil. Isi `aktorId` dengan pengguna yang melakukan aksi: ia tidak ikut dikirimi, begitu juga penerima yang saling memblokir dengannya.

```ts
// Dev 3 · POST /api/groups/:id/meja → anggota Grup
await kirimNotifikasi({
  penerimaIds: anggotaIds,
  aktorId: user.id,
  notifikasi: { jenis: "meja_baru", data: { mejaId: meja.id, grupNama: grup.nama, topik: meja.topik, mulaiRencana } },
}, transaction);

// Dev 3 · POST /api/meja/:id/cancel → peserta yang sudah gabung
notifikasi: { jenis: "meja_batal", data: { mejaId, grupNama, topik, otomatis: false, alasan: body.alasan ?? null } }

// Dev 2 · POST /api/groups/:id/requests → Owner
notifikasi: { jenis: "permintaan_gabung", data: { grupId, grupNama, pemohonUsername } }

// Dev 2 · PATCH /api/groups/:id/requests/:reqId → pemohon (aktorId = Owner)
notifikasi: { jenis: "permintaan_diterima", data: { grupId, grupNama } }   // atau "permintaan_ditolak"
```

**Batal otomatis lewat `pg_cron` (Dev 3).** Fungsi SQL tidak bisa memanggil helper TypeScript, jadi tulis bentuk `data` yang sama:

```sql
insert into notifikasi (profile_id, jenis, data)
select mp.profile_id, 'meja_batal',
  jsonb_build_object('mejaId', m.id, 'grupNama', g.nama, 'topik', m.topik, 'otomatis', true, 'alasan', null)
from meja m
join grup g on g.id = m.grup_id
join meja_peserta mp on mp.meja_id = m.id
where m.id = <meja yang dibatalkan>;
```

Notifikasi dengan `data` yang tidak cocok skema tetap tampil dengan teks umum, jadi satu baris rusak tidak membuat daftar gagal dimuat.

## Realtime

Channel Supabase Realtime **Broadcast** `meja:<id>`. Route handler mengirim event **setelah** update database berhasil; klien tidak pernah mengirim event sendiri. Bentuk event = `MejaRealtimeEvent`.

Kirim dengan `siarkanKeMeja(mejaId, event)` dari `src/lib/realtime.ts` (lewat REST, tanpa subscribe). Nama event Broadcast sama dengan `tipe`, jadi klien bisa mendengarkan satu jenis saja: `.on("broadcast", { event: "jawaban_dibuka" }, ...)`. Gagal kirim tidak membatalkan aksi; klien mengambil keadaan terbaru lewat GET saat tersambung ulang.

```jsonc
{ "tipe": "jam", "jam": { "status": "berlangsung", "segmenAktifId": "sg-4...", "...": "..." }, "segmen": [ ... ] }
{ "tipe": "segmen", "segmen": [ ... ] }
{ "tipe": "checkin", "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" }, "checkinAt": "...", "jumlahHadir": 4 }
{ "tipe": "pulang", "profilId": "c3d4...", "pulangAt": "..." }
{ "tipe": "dikeluarkan", "profilId": "c3d4..." }
{ "tipe": "dibatalkan", "alasan": "Host sakit" }
{ "tipe": "quiz_progres", "segmenId": "sg-5...", "selesaiMenjawab": 3, "jumlahHadir": 5 }
{ "tipe": "tampilan", "segmenId": "sg-6...", "indeks": 2 }
{ "tipe": "jawaban_dibuka", "segmenId": "sg-7...", "itemId": "bs-1...", "jawaban": "..." }
```

Saat Host menekan "Lanjut" dari segmen Quiz, event `jam` menandai segmen itu `selesai`; klien peserta lalu memanggil `GET /api/segmen/:segmenId/quiz/hasil`.

Klien yang baru membuka halaman (atau tersambung ulang) mengambil keadaan terbaru lewat `GET /api/meja/:id`, lalu mendengarkan event.

## Perhitungan waktu (wajib pakai `clock.ts`)

| Angka | Fungsi |
| --- | --- |
| Jam Meja di layar Host & peserta | `detikMeja(jam, now)` |
| "Waktumu" di layar peserta | `detikPeserta(jam, saya.mejaDetikSaatCheckin, null, now)` |
| `durasi_detik` saat Pulang duluan / Meja selesai (server) | `detikPeserta(jam, meja_detik_saat_checkin, null, now)` |
| `meja_detik_saat_checkin` saat check-in (server) | `detikMeja(jam, now)` |
| Timer "Waktu segmen ini" dan realita segmen | `detikSegmen(segmen, jam, now)` |
| Tanda merah segmen molor | `segmenMolor(segmen, jam, now)` |
| Label tombol "Lanjut ke …" | `segmenBerikutnya(segmen, jam.segmenAktifId)` |
| Status baru saat Host menekan tombol (server) | `terapkanAksi(jam, segmen, aksi, now)` |
| Tampilan "1 j 40 m" / "12:05" | `formatDurasi(detik)` / `formatTimer(detik)` |

Dengan menyimpan `meja_detik_saat_checkin`, istirahat yang terjadi sebelum peserta datang tidak ikut terpotong dari waktunya.

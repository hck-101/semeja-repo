# API Contract

Kontrak ini melengkapi [daftar endpoint](api.md) dengan bentuk data persis untuk titik temu antar-developer. **Sumber kebenarannya adalah kode di [`src/contracts/`](../src/contracts/index.ts)**: skema Zod + tipe TypeScript yang di-import oleh frontend dan backend. Dokumen ini berisi contoh JSON supaya mudah dibaca.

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
| `grup.ts` | Dev 2 | `GrupRingkas`, `GrupDetail`, `KeanggotaanSaya`, Rak, `Leaderboard` | Dev 3, Dev 4 |
| `tempat.ts` | Dev 4 | `Tempat`, `AreaPrivat`, `LokasiMeja`, `TIPE_TEMPAT_UMUM` | Dev 3 |
| `meja.ts` | Dev 3 | `MejaRingkas`, `MejaDetail`, `JamMeja`, `Segmen`, body Meja & segmen, `MejaRealtimeEvent`, `ReviewMeja` | Dev 1, Dev 2, Dev 4 |
| `clock.ts` | Dev 3 | `detikMeja`, `detikPeserta`, `detikSegmen`, `segmenBerikutnya`, `terapkanAksi`, `AKSI_SAH` | Dev 1, Dev 3 |
| `discover.ts` | Dev 4 | Query dan respons peta/daftar | Dev 4 |
| `moderasi.ts` | Dev 4, Dev 5 | Notifikasi, blokir, laporan, admin, AI | Semua |

Pasang dependensi `zod` di repo. Atur path alias `@/contracts` → `src/contracts` di `tsconfig.json`.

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
| `ACCOUNT_FROZEN` | 403 | Akun dibekukan admin |
| `PROFILE_INCOMPLETE` | 403 | Sudah signUp tapi belum POST `/api/profile` |
| `SESSION_ALREADY_ACTIVE` / `SESSION_NOT_ACTIVE` | 409 | Mulai sesi solo saat masih ada yang aktif / stop sesi yang sudah selesai |
| `NOT_GROUP_MEMBER` / `NOT_GROUP_OWNER` | 403 | Aksi butuh keanggotaan / peran Owner |
| `ALREADY_MEMBER` / `REQUEST_ALREADY_PENDING` | 409 | Gabung ulang / minta ulang |
| `GROUP_IS_PRIVATE` | 403 | `/join` ke Grup privat (pakai `/requests`) |
| `INVALID_INVITE_CODE` | 404 | Kode undangan salah |
| `CANNOT_OPEN_MEJA` | 403 | Bukan Owner dan tidak punya izin buka Meja |
| `FILE_TOO_LARGE` / `FILE_TYPE_NOT_ALLOWED` | 422 | Upload Rak > 10 MB / tipe tidak diizinkan |
| `PLACE_NOT_PUBLIC` | 422 | Grup publik memilih tempat yang bukan tempat umum |
| `PLACE_NOT_FOUND` | 404 | Place ID tidak ditemukan Google |
| `INVALID_TIME_RANGE` | 422 | Total durasi segmen > 12 jam |
| `NOT_MEJA_HOST` | 403 | Aksi khusus Host/co-host |
| `MEJA_NOT_EDITABLE` | 409 | Edit Meja yang sudah dimulai |
| `MEJA_CLOSED` | 409 | Aksi pada Meja selesai/dibatalkan |
| `MEJA_NOT_TODAY` | 409 | Check-in di luar hari Meja |
| `INVALID_CLOCK_TRANSITION` | 409 | Aksi jam tidak sah untuk status sekarang (lihat `AKSI_SAH`) |
| `INVALID_QR_TOKEN` | 422 | Token QR salah atau kedaluwarsa |
| `ALREADY_CHECKED_IN` / `NOT_CHECKED_IN` | 409 | Check-in ulang / pulang sebelum check-in |
| `BLOCKED` | 404 | Saling blokir; sengaja 404 supaya tidak bocor |
| `NOT_ADMIN` | 403 | Endpoint admin |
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
{ "isAnggota": true, "peran": "anggota", "bolehBukaMeja": false, "permintaanPending": false }
```

Tampilkan tombol **+ Buka Meja** hanya jika `bolehBukaMeja` = `true`. Server tetap mengecek ulang.

### `LokasiMeja` (Dev 4 → Dev 3; server memilih bentuknya, ADR-0005)

Grup publik, atau anggota Grup privat:

```jsonc
{
  "tingkat": "persis",
  "tempat": {
    "id": "t-91...",
    "googlePlaceId": "ChIJ...",
    "nama": "KCF Kemang",
    "alamat": "Jl. Kemang Raya No. 1, Jakarta Selatan",
    "lokasi": { "lat": -6.2615, "lng": 106.8106 },
    "tipeUtama": "cafe",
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
  "bio": "Lagi persiapan IELTS",
  "minatIds": ["m-english-uuid"]
}
// 201
{ "data": { "id": "a1b2...", "username": "rina", "nama": "Rina", "bio": "Lagi persiapan IELTS", "pendidikan": null,
  "minat": [{ "id": "m-english-uuid", "nama": "English" }],
  "tanggalLahir": "2004-05-17", "isAdmin": false, "status": "aktif", "grup": [] } }
// 422
{ "error": { "code": "UNDER_AGE", "message": "Semeja hanya untuk pengguna 18 tahun ke atas" } }
```

### 2. `POST /api/places/resolve` (Dev 4 → dipakai form Buka Meja Dev 3)

```jsonc
// request
{ "googlePlaceId": "ChIJ...", "sessionToken": "3f0e..." }
// 200
{ "data": { "id": "t-91...", "googlePlaceId": "ChIJ...", "nama": "KCF Kemang", "alamat": "Jl. Kemang Raya No. 1, Jakarta Selatan",
  "lokasi": { "lat": -6.2615, "lng": 106.8106 }, "tipeUtama": "cafe", "isPublik": true, "kecamatan": "Mampang Prapatan" } }
```

Tanpa rundown, klien mengirim satu segmen `{ "aktivitas": "belajar_mandiri", "durasiRencanaMenit": <durasi pilihan Host> }`.

Form Buka Meja di Grup publik menonaktifkan tempat dengan `isPublik: false` dan menampilkan pesan "Grup publik hanya bisa memakai tempat umum".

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
      "mulaiRencana": "2026-12-13T06:00:00.000Z", "status": "menunggu", "mulaiAt": null, "selesaiAt": null, "jedaDetik": 0 },
    { "id": "sg-2...", "urutan": 2, "aktivitas": "istirahat", "catatan": null, "durasiRencanaMenit": 10,
      "mulaiRencana": "2026-12-13T06:30:00.000Z", "status": "menunggu", "mulaiAt": null, "selesaiAt": null, "jedaDetik": 0 }
  ],
  "jam": { "status": "terjadwal", "jamMulaiAt": null, "istirahatSejak": null, "totalIstirahatDetik": 0, "selesaiAt": null, "segmenAktifId": null, "serverNow": "2026-12-12T10:00:00.000Z" },
  "saya": { "isHost": false, "isCohost": false, "sudahGabung": true, "checkinAt": null, "pulangAt": null, "mejaDetikSaatCheckin": null },
  "keanggotaan": { "isAnggota": true, "peran": "anggota", "bolehBukaMeja": false, "permintaanPending": false },
  "peserta": [ { "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" }, "checkinAt": null, "pulangAt": null } ]
} }
```

Jika `lokasi.tingkat` = `"area"`, server mengirim `patokanTeks` dan `patokanFotoUrl` = `null`. `peserta` = `null` jika saya bukan peserta.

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
// 422 INVALID_QR_TOKEN · 409 MEJA_NOT_TODAY · 409 ALREADY_CHECKED_IN
```

Halaman Host meminta token baru setiap ±50 detik (sebelum `berlakuSampai`).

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
GET /api/discover/map?swLat=-6.30&swLng=106.75&neLat=-6.20&neLng=106.86&waktu=hari_ini&minat=00000000-0000-4000-8000-000000000001
```

Query wajib memuat batas koordinat yang valid. `waktu` bernilai `sekarang`, `hari_ini` (default), atau `minggu_ini`; `minat` opsional berupa maksimal 20 ID minat dipisahkan koma dan dicocokkan ke nama minat yang muncul di mapel atau topik. Respons memakai `titik[]` untuk lokasi persis dan `area[]` untuk Meja privat yang lokasinya disamarkan. Kartu Meja di dalam area tidak memuat nama tempat, alamat, atau koordinat tempat.

```jsonc
{ "data": {
  "titik": [
    { "tempatId": "t-91...", "nama": "Perpustakaan Kemang", "alamat": "Jl. Kemang Raya, Jakarta Selatan",
      "lokasi": { "lat": -6.2615, "lng": 106.8106 },
      "meja": [ { "id": "mj-55...", "grup": { "id": "g-12...", "nama": "English Club", "visibilitas": "publik" },
        "mapel": "Bahasa Inggris", "topik": "Latihan speaking", "mulaiRencana": "2026-12-13T06:00:00.000Z",
        "selesaiRencana": "2026-12-13T07:00:00.000Z", "status": "terjadwal", "aktivitasSekarang": null,
        "jumlahGabung": 6, "jumlahHadir": 0 } ] }
  ],
  "area": [
    { "kecamatan": "Kebayoran Baru", "label": "Area Kebayoran Baru · 3 Meja privat",
      "pusat": { "lat": -6.2433, "lng": 106.7993 }, "jumlahMeja": 3,
      "meja": [ { "id": "mj-60...", "grup": { "id": "g-13...", "nama": "Ruang Belajar", "visibilitas": "privat" },
        "mapel": "Matematika", "topik": "Aljabar linear", "mulaiRencana": "2026-12-13T06:30:00.000Z",
        "selesaiRencana": "2026-12-13T07:30:00.000Z", "status": "terjadwal", "aktivitasSekarang": null,
        "jumlahGabung": 4, "jumlahHadir": 0 } ] }
  ]
} }
```

### 9. `GET /api/discover/list` (Dev 4)

```
GET /api/discover/list?lat=-6.26&lng=106.81&waktu=hari_ini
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

## Realtime

Channel Supabase Realtime **Broadcast** `meja:<id>`. Route handler mengirim event **setelah** update database berhasil; klien tidak pernah mengirim event sendiri. Bentuk event = `MejaRealtimeEvent`.

```jsonc
{ "tipe": "jam", "jam": { "status": "berlangsung", "segmenAktifId": "sg-4...", "...": "..." }, "segmen": [ ... ] }
{ "tipe": "segmen", "segmen": [ ... ] }
{ "tipe": "checkin", "profil": { "id": "c3d4...", "username": "budi", "nama": "Budi" }, "checkinAt": "...", "jumlahHadir": 4 }
{ "tipe": "pulang", "profilId": "c3d4...", "pulangAt": "..." }
{ "tipe": "dikeluarkan", "profilId": "c3d4..." }
{ "tipe": "dibatalkan", "alasan": "Host sakit" }
```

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

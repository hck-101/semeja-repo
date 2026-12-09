# Catatan Dev 4 untuk tim

Dev 4 memegang Tempat (Geoapify), peta dan daftar Meja, notifikasi, serta Challenge Bedah soal dan Diskusi. Catatan ini merangkum apa yang sudah tersedia, apa yang perlu kamu panggil atau pasang dari fitur itu, dan keputusan yang masih ditunggu. Detail bentuk data tetap ada di [api-contract.md](api-contract.md) dan `src/contracts/`.

Per 8 Desember 2026.

## Status branch

| Branch | Isi | Status |
| --- | --- | --- |
| `places-search-fix` | Tabel `tempat`, proxy Geoapify, `PlacePicker` | Sudah merge ke `development` |
| `places-map-fix` | Peta Leaflet, `GET /api/discover/map`, `GET /api/discover/interests` | PR menunggu review |
| `places-list-filter-fix` | `GET /api/discover/list`, tampilan Daftar, tombol Peta/Daftar di `/peta` | PR bertumpuk di atas `places-map-fix`; merge setelahnya |
| `places-notifications` | Tabel `notifikasi`, `kirimNotifikasi()`, `/api/notifications`, halaman `/notifikasi`, lonceng di header | Sudah di-push, menunggu merge |
| `bedah-soal-diskusi` (PR #13) | Tabel konten, kontrak, service, endpoint buka jawaban, helper Realtime, komponen editor dan tampilan | Menunggu PR meja Dev 3 dan endpoint konten Dev 5 |

## Yang perlu kamu lakukan

### Dev 1

- **Penampil tersinkron.** Bedah soal dan Diskusi memakai penampil Next/Prev milikmu. Bedah soal butuh satu tambahan: tombol "Tampilkan jawaban" per soal yang memanggil `POST /api/segmen/:segmenId/bedah-soal/:itemId/buka`. Bentuk item ada di `BedahSoalItem` (`src/contracts/bedah-diskusi.ts`). Kabari Dev 4 bentuk props penampilnya supaya tampilan soal dan pemantik bisa langsung dipasang.
- **Event Realtime.** Kirim event `tampilan` dengan `siarkanKeMeja()` (lihat [Realtime](#realtime)). Event itu belum ada di union `MejaRealtimeEvent`; tambahkan saat endpoint `tampilan` dibuat.
- **Migrasi `profiles` harus jalan lebih dulu** dari migrasi `notifikasi`, karena `notifikasi.profile_id` merujuk ke sana.
- **`layout.tsx`.** Branch notifikasi menambah lonceng di header. Kalau kamu juga mengubah header, perkirakan bentrok kecil di file itu.

### Dev 2

Kirim notifikasi dari route kamu, di dalam transaksi yang sama dengan aksinya:

| Route | Jenis | Penerima |
| --- | --- | --- |
| `POST /api/groups/:id/requests` | `permintaan_gabung` | Owner |
| `PATCH /api/groups/:id/requests/:reqId` | `permintaan_diterima` / `permintaan_ditolak` | Pemohon |
| Tindakan laporan oleh Owner | `laporan_ditangani` | Pelapor |
| Pembekuan | `dibekukan` | Pengguna yang dibekukan |

Contoh pemanggilan ada di bagian [Notifikasi](#notifikasi).

- **Arti "minggu ini".** Filter penemuan memakai "7 hari ke depan", sedangkan leaderboard memakai minggu kalender mulai Senin. Perlu disepakati; lihat [Keputusan yang ditunggu](#keputusan-yang-ditunggu).

### Dev 3

- **Pemilih tempat di form Buka Meja.** Pakai `PlacePicker` dari `@/components/places/PlacePicker`:

  ```tsx
  <PlacePicker grupVisibilitas={grup.visibilitas} value={tempat} onChange={setTempat} accessToken={token} />
  ```

  `onChange` memberi objek `Tempat`; simpan `tempat.id` ke `meja.tempat_id`. Untuk Grup publik, pemilih hanya menerima tempat umum. Cek yang sama di server (`PLACE_NOT_PUBLIC`) sudah ada di route-mu.
- **Urutan migrasi:**
  1. `tempat`: sudah ada di `development`;
  2. migrasi `meja`-mu;
  3. `20261208120000-create-bedah-soal-diskusi` (merujuk `meja_segmen`).
- **Notifikasi Meja.** Kirim `meja_baru` dari `POST /api/groups/:id/meja` (ke anggota Grup) dan `meja_batal` dari `POST /api/meja/:id/cancel` (ke peserta). Batal otomatis lewat `pg_cron` tidak bisa memanggil helper TypeScript. Pakai contoh `INSERT` di bagian 14 api-contract supaya bentuk `data`-nya sama.
- **Kartu rundown.** Saat segmen Bedah soal atau Diskusi berjalan, pasang `BedahSoalTampilan`/`PemantikTampilan` di kartu rundown, dan pasang `BedahSoalEditor`/`DiskusiEditor` di halaman Meja sebelum Meja dimulai (lihat [Komponen siap pakai](#komponen-siap-pakai)). Dengarkan event `jawaban_dibuka` di channel `meja:<id>`; payload-nya sudah membawa teks jawaban, jadi tidak perlu mengambil ulang.
- **Kolom minat di Meja.** Lihat [Keputusan yang ditunggu](#keputusan-yang-ditunggu).

### Dev 5

- **Endpoint konten bersama.** Masukkan `SimpanBedahSoalBody` dan `SimpanDiskusiBody` ke union `SimpanKontenBody`, serta `KontenBedahSoal` dan `KontenDiskusi` ke `KontenSegmen`. Lalu panggil fungsi dari `src/lib/bedah-diskusi.ts`:

  | Fungsi | Di endpoint | Catatan |
  | --- | --- | --- |
  | `ambilBedahSoal(segmenId, "host" \| "peserta")` | GET konten | Untuk `"peserta"`, jawaban yang belum dibuka sudah `null` dari SQL |
  | `gantiBedahSoal(segmenId, item, transaction)` | PUT konten | Hapus lalu isi ulang; semua soal kembali tertutup |
  | `ambilPemantik(segmenId)` | GET konten | Diskusi tidak punya isi rahasia |
  | `gantiPemantik(segmenId, pemantik, transaction)` | PUT konten | |

  Cek Host, aktivitas segmen, dan `kontenTerkunci()` tetap dilakukan di endpoint-mu sebelum memanggil `ganti*`.
- **`kontenTerkunci()` dan `CONTENT_NOT_OPEN`** belum ada di kode (`challenge.ts` masih versi ADR-0013). Editor Bedah soal dan Diskusi menunggu keduanya.
- **Helper AI (P1).** Generate Bedah soal mode `jawab`/`topik` dan pemantik Diskusi akan memakai helper-mu. Keluarannya cukup lolos `SimpanBedahSoalBody`/`SimpanDiskusiBody`.
- **Notifikasi laporan.** Kirim `laporan_baru` ke Owner dari `POST /api/reports`. `kirimNotifikasi()` membaca tabel `blokir`, jadi migrasi `blokir` harus sudah ada.
- **Aturan blokir di penemuan.** Lihat [Keputusan yang ditunggu](#keputusan-yang-ditunggu).
- **`.env.example`** di `development` belum memuat `DATABASE_URL`.
- **Data dummy tempat.** Kalau seeder menulis langsung ke `tempat`, isi kolom geografi dengan `extensions.ST_SetSRID(extensions.ST_MakePoint(lng, lat), 4326)::extensions.geography` (PostGIS ada di schema `extensions`). `is_publik` harus `true` hanya untuk tipe yang ada di `TIPE_TEMPAT_UMUM` atau subkategorinya, supaya Grup publik bisa memakainya.

## Referensi fitur

### Tempat (Geoapify)

- Klien tidak pernah memanggil Geoapify langsung. Pakai `GET /api/places/autocomplete` dan `POST /api/places/resolve`; `GEOAPIFY_API_KEY` hanya ada di server.
- Hasil di-cache di tabel `tempat` (`external_place_id` unik). Pusat kecamatan dipakai ulang dari tempat tersimpan dalam radius 15 km supaya hemat kredit (kuota gratis 3.000 kredit/hari).
- `isPublik` dihitung server dari `TIPE_TEMPAT_UMUM` (`src/contracts/tempat.ts`).

### Privasi lokasi (ADR-0005)

Setiap layar yang menampilkan lokasi Meja memakai `LokasiMeja`, yang punya dua bentuk:

- `tingkat: "persis"`: Grup publik, Owner, atau anggota Grup privat. Nama, alamat, dan titik tempat ikut dikirim.
- `tingkat: "area"`: non-anggota Grup privat. Hanya kecamatan dan pusat kecamatan.

Di peta dan daftar, nama, alamat, dan titik asli dikosongkan langsung di SQL, jadi tidak pernah sampai ke server Next.js. Ikuti pola yang sama jika halamanmu menampilkan lokasi Meja.

### Peta dan Daftar

| Endpoint | Isi |
| --- | --- |
| `GET /api/discover/map` | Titik per tempat + lingkaran per kecamatan; maksimal 500 Meja per permintaan |
| `GET /api/discover/list` | Meja dikelompokkan per Grup, urut jarak; `{ data, nextCursor }` di tingkat teratas; 20 per halaman |
| `GET /api/discover/interests` | Daftar minat untuk filter |

- Tampilan Daftar ada di `/peta?tampilan=daftar`.
- Meja yang sedang berjalan selalu ikut tampil di semua pilihan waktu.
- Meja disembunyikan jika host, co-host, atau peserta mana pun saling memblokir dengan pengguna.

### Notifikasi

```ts
import { kirimNotifikasi } from "@/lib/notifikasi";

await kirimNotifikasi({
  penerimaIds: anggotaIds,
  aktorId: user.id, // pelaku tidak ikut dikirimi, begitu juga penerima yang saling memblokir dengannya
  notifikasi: { jenis: "meja_baru", data: { mejaId: meja.id, grupNama: grup.nama, topik: meja.topik, mulaiRencana } },
}, transaction);
```

- Panggil di dalam transaksi route pemicu, supaya notifikasi ikut batal jika aksinya gagal.
- Pengirim tidak menulis teks. Server menyusun judul, isi, dan tautan dari `data`; bentuk `data` per jenis ada di `DataNotifikasi` (`moderasi.ts`).
- Jenis yang tersedia: `meja_baru`, `meja_batal`, `permintaan_gabung`, `permintaan_diterima`, `permintaan_ditolak`, `laporan_baru`, `laporan_ditangani`, `dibekukan`.

### Bedah soal dan Diskusi

- Tabel `bedah_soal_item` (`segmen_id`, `urutan`, `soal`, `jawaban`, `dibuka_at`) dan `diskusi_pemantik` (`segmen_id`, `urutan`, `teks`). Nama tabel dan kolom `id`/`segmen_id` cocok dengan model di `src/models/terkait-meja.ts`.
- `POST /api/segmen/:segmenId/bedah-soal/:itemId/buka`:
  - hanya Host/co-host, dan hanya saat segmen `berjalan` (409 `SEGMENT_NOT_RUNNING`);
  - aman dipanggil berulang: event disiarkan lagi supaya peserta yang tertinggal ikut melihat;
  - mengirim event `{ tipe: "jawaban_dibuka", segmenId, itemId, jawaban }`.
- Kode error baru: `SEGMENT_NOT_RUNNING` (409), juga dipakai endpoint `tampilan` milik Dev 1.

#### Komponen siap pakai

Semua ada di `src/components/bedah-diskusi/`. Komponen menerima data lewat props dan tidak mengambil konten sendiri, jadi halaman yang memasangnya cukup memanggil `GET /api/segmen/:id/konten` (Dev 5) dan meneruskan hasilnya. Jangan lupa state loading dan error untuk permintaan GET itu sendiri.

| Komponen | Dipasang di | Props penting |
| --- | --- | --- |
| `BedahSoalEditor` | Halaman Meja, sebelum Meja dimulai (Host/co-host) | `awal` (item versi Host), `sumber`, `terkunci` = `kontenTerkunci()`, `onTersimpan?` |
| `DiskusiEditor` | Sama | `awal` (pemantik), `sumber`, `terkunci`, `onTersimpan?` |
| `BedahSoalTampilan` | Kartu rundown saat segmen berjalan, di dalam penampil Dev 1 | `item` = soal di `indeksTampil`, `posisi`, `total`, `bisaBukaJawaban` (Host/co-host), `onDibuka` |
| `PemantikTampilan` | Sama | `pemantik` di `indeksTampil`, `posisi`, `total` |

- Editor menyimpan sendiri lewat `PUT /api/segmen/:id/konten`. Isian tidak hilang saat simpan gagal, dan form dikunci selama menyimpan supaya tidak terkirim dua kali. Saat `terkunci`, editor berubah menjadi daftar baca-saja.
- Untuk memperbarui daftar soal, pakai `terapkanJawabanDibuka(item, segmenId, event)` dari `bedah-soal-state.ts`, baik dari `onDibuka` (HP Host) maupun dari event `jawaban_dibuka` (HP peserta). Event untuk segmen lain otomatis diabaikan.

```tsx
const [soal, setSoal] = useState(konten.item);

// HP Host: hasil tombol "Tampilkan jawaban"
<BedahSoalTampilan
  segmenId={segmen.id} accessToken={token}
  item={soal[indeksTampil] ?? null} posisi={indeksTampil + 1} total={soal.length}
  bisaBukaJawaban={isHost && segmen.status === "berjalan"}
  onDibuka={(item) => setSoal((s) => terapkanJawabanDibuka(s, segmen.id, { segmenId: segmen.id, itemId: item.id, jawaban: item.jawaban }))}
/>

// HP peserta: event Realtime
channel.on("broadcast", { event: "jawaban_dibuka" }, ({ payload }) =>
  setSoal((s) => terapkanJawabanDibuka(s, segmen.id, payload)));
```

Validasi `payload` dengan `MejaRealtimeEvent` sebelum dipakai, karena isi Broadcast tidak diketik.

### Realtime

Belum ada route yang mengirim Broadcast, jadi Dev 4 menyediakan helper bersama di `src/lib/realtime.ts`:

```ts
import { siarkanKeMeja } from "@/lib/realtime";

await siarkanKeMeja(meja.id, { tipe: "checkin", profil, checkinAt, jumlahHadir });
```

- Dikirim lewat REST (`httpSend`), jadi route tidak perlu subscribe. Payload divalidasi dengan `MejaRealtimeEvent`.
- Nama event Broadcast sama dengan `tipe`. Di klien: `.on("broadcast", { event: "jawaban_dibuka" }, ...)`.
- Panggil setelah database berhasil diubah. Gagal kirim tidak membatalkan aksi; klien mengambil keadaan terbaru lewat GET saat tersambung ulang.
- Kalau tim memutuskan memakai channel private (RLS di `realtime.messages`), helper ini perlu opsi `private: true`.

## Keputusan yang ditunggu

| Topik | Keadaan sekarang | Perlu dari |
| --- | --- | --- |
| Filter minat | Tabel `meja` tidak punya kolom minat, jadi filter mencocokkan nama minat dengan teks `mapel`/`topik` | Dev 3 (kolom/relasi minat di Meja), Dev 1 (tabel minat) |
| Aturan blokir di penemuan | Meja disembunyikan jika host, co-host, atau peserta mana pun terkait blokir dengan pengguna | Konfirmasi Dev 5 |
| Arti "minggu ini" | Penemuan: 7 hari ke depan. Leaderboard: minggu kalender mulai Senin | Kesepakatan Dev 2 dan Dev 4 |
| Channel Realtime publik atau private | Helper memakai channel publik | Dev 5 |

Pertanyaan tentang bagian Dev 4 bisa langsung ditanyakan di grup tim atau di PR yang bersangkutan.

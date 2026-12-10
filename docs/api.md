# API Docs

Bentuk data persis tiap request/response, contoh JSON, dan kode error ada di [API Contract](api-contract.md) dan [`src/contracts/`](../semeja/src/contracts/index.ts).

## Konvensi

- **Base URL:** `/api` (Next.js Route Handlers di Vercel). Semua body dan respons berupa JSON.
- **Auth:** login/daftar lewat Supabase Auth di klien. Setiap request ke `/api` mengirim header `Authorization: Bearer <access_token>`; server memverifikasi token dengan Supabase.
- **Akses data:** semua data aplikasi dibaca dan ditulis lewat `/api` dengan **Sequelize** (ADR-0014). Klien tidak membaca tabel langsung; `supabase-js` di klien hanya untuk login, upload file ke signed URL, dan mendengarkan Realtime. Karena Sequelize melewati RLS, setiap route **wajib** mengecek izin sendiri (anggota, Owner, Host, dibekukan, alamat privat).
- **Respons sukses:** `{ "data": ... }`. Daftar berhalaman: `{ "data": [...], "nextCursor": "..." }`.
- **Respons error:** `{ "error": { "code": "MEJA_NOT_STARTED", "message": "..." } }` dengan status 400 validasi, 401 belum login, 403 tidak berizin, 404 tidak ditemukan, 409 konflik status, 422 aturan bisnis dilanggar, 429 terlalu sering.
- **Waktu:** ISO 8601 UTC di API; ditampilkan dalam WIB di klien.
- **Prioritas** (kolom P) mengikuti [PRD](prd.md): P0/P1/P2.

## Akun, topik, sesi & statistik

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| POST | `/api/profile` | `nama, username, tanggalLahir, pendidikan?, bio?` dan `minatNama` atau `minatIds` | Melengkapi profil setelah Supabase signUp dan membuat topik awal. `minatNama` memuat 1–20 nama, masing-masing 1–40 karakter. 422 `UNDER_AGE` jika usia < 18; 409 `USERNAME_TAKEN` jika username dipakai | P0 |
| GET | `/api/me` | — | Profil sendiri + minat + Grup yang diikuti | P0 |
| PATCH | `/api/me` | `nama?, bio?, pendidikan?, minatNama?` atau `minatIds?` | Profil terbaru. `minatNama` berisi hingga 20 nama, masing-masing 1–40 karakter. Array kosong menghapus minat profil. Kirim salah satu bentuk minat saja | P0 |
| GET | `/api/users/:username` | — | Profil publik (tanpa tanggal lahir). 404 jika saling blokir | P0 |
| GET | `/api/minat` | — | Daftar ID dan nama minat untuk klien yang masih mengirim `minatIds` | P0 |
| GET | `/api/topics` | — | Topik milik sendiri | P0 |
| POST | `/api/topics` | `nama, warna?` | Topik baru | P0 |
| PATCH / DELETE | `/api/topics/:id` | `nama?, warna?, urutan?` | Hanya pemilik | P0 |
| POST | `/api/sessions` | `topicId, mode: pomodoro\|kustom, durasiRencanaMenit` | Mulai sesi solo; 409 jika masih ada sesi solo aktif | P0 |
| POST | `/api/sessions/:id/stop` | — | Menyimpan `selesai_at` dan `durasi_detik` | P0 |
| GET | `/api/sessions/active` | — | Sesi aktif (untuk memulihkan timer setelah refresh) | P0 |
| GET | `/api/sessions/latest` | — | Sesi Solo terakhir yang sudah selesai milik pengguna login, atau `null` | P0 |
| GET | `/api/stats` | `range=day\|week\|month, date` | Total, per hari, dan per topik. Setiap baris per topik memuat `sumber` (`solo` atau `meja`). Topik Meja diambil dari Meja yang terkait dengan sesi. | P0 |

## Grup, anggota, Rak & leaderboard

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| POST | `/api/groups` | `nama, deskripsi?, foto?, visibilitas: publik\|privat` | Grup baru; pembuat jadi Owner; `invite_code` dibuat | P0 |
| GET | `/api/groups?mine=1` | — | Grup yang diikuti | P0 |
| GET | `/api/groups?discover=1` | `q?` (maks. 60 karakter, potongan nama Grup) | Temukan Grup: `GrupTemuan[]` (maks. 30), Grup publik & privat yang belum saya ikuti, anggota terbanyak lebih dulu. Grup yang Owner-nya saling blokir dengan saya disembunyikan. Tanpa `mine=1`/`discover=1` → 400 | P0 |
| GET | `/api/groups/:id` | — | Detail Grup + peran saya. Meja akan datang dan riwayat diambil terpisah lewat `GET /api/groups/:id/meja` | P0 |
| PATCH | `/api/groups/:id` | `nama?, deskripsi?, foto?, visibilitas?` | Hanya Owner | P0 |
| POST | `/api/groups/:id/join` | — | Grup publik: langsung jadi anggota. Privat: 403, gunakan requests | P0 |
| POST | `/api/groups/invite-preview` | `code` | Pengguna login melihat nama, visibilitas, dan status keanggotaan Grup dari kode undangan sebelum memilih bergabung | P0 |
| POST | `/api/groups/join-by-code` | `code` | Gabung lewat link undangan (privat pun langsung masuk) | P0 |
| POST | `/api/groups/:id/requests` | `pesan` | Permintaan gabung Grup privat; notifikasi ke Owner | P0 |
| GET | `/api/groups/:id/requests` | `status=pending` | Hanya Owner | P0 |
| PATCH | `/api/groups/:id/requests/:reqId` | `status: diterima\|ditolak` | Hanya Owner; diterima → jadi anggota; notifikasi ke pemohon | P0 |
| GET | `/api/groups/:id/members` | — | Anggota + peran + izin buka Meja | P0 |
| POST | `/api/groups/:id/members` | `username` | Owner menambah anggota | P0 |
| PATCH | `/api/groups/:id/members/:userId` | `bolehBukaMeja: boolean` | Hanya Owner | P0 |
| DELETE | `/api/groups/:id/members/:userId` | — | Owner mengeluarkan anggota, atau anggota keluar sendiri | P0 |
| GET | `/api/groups/:id/rak` | — | Item Rak; hanya anggota | P1 |
| POST | `/api/groups/:id/rak` | `jenis: link, judul, url` | Tambah link (YouTube/Drive) | P1 |
| POST | `/api/groups/:id/rak/upload-url` | `namaFile, mime, ukuran` | Signed upload URL Supabase Storage; tolak > 10 MB atau tipe selain PDF/gambar/dokumen | P1 |
| POST | `/api/groups/:id/rak/file` | `judul, storagePath, ukuran, mime` | Mencatat file setelah upload selesai | P1 |
| DELETE | `/api/rak/:id` | — | Pengunggah atau Owner | P1 |
| GET | `/api/groups/:id/leaderboard` | `range=week\|all` | Ranking anggota dari waktu Meja grup ini; minggu = Senin–Minggu WIB | P1 |

## Tempat, Meja, check-in & jam Meja

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/places/autocomplete` | `q, sessionToken?, lat?, lng?, umum=1?` | `{ saran, sumber }`. Proxy Geoapify Address Autocomplete untuk Indonesia. `umum=1` mencari titik tempat untuk Grup publik. Mulai 90% kuota harian, saran diambil dari tempat tersimpan (`sumber: "cache"`), dengan kategori umum jika diminta. sessionToken opsional untuk kompatibilitas klien | P0 |
| POST | `/api/places/resolve` | `{ placeId, sessionToken? }` | Autentikasi, cek cache `tempat`, ambil Place Details bila perlu, simpan kecamatan, pusat kecamatan, kota/kabupaten, dan provinsi. Respons memuat kategori dan `isPublik` | P0 |
| GET | `/api/groups/:id/meja` | — | Hanya anggota. `{ akanDatang: MejaRingkas[], riwayat: MejaRingkas[] }`: akan datang = belum selesai/dibatalkan, mulai paling awal dulu; riwayat = selesai/dibatalkan, terbaru dulu (maks. 20). Meja yang melibatkan pengguna yang saling blokir disembunyikan | P0 |
| POST | `/api/groups/:id/meja` | `mapel, topik, mulaiRencana, segmen[] (aktivitas, durasiRencanaMenit, catatan?, topik?), tempatId, patokanTeks?, patokanFotoPath?, suasana?, cohostId?, materiRakIds?` | Hanya Owner/anggota berizin. Pengguna yang dibekukan di Grup ini → 403 `FROZEN_IN_GROUP`. Server menghitung `selesaiRencana`. Grup publik + tempat tidak publik → 422. Notifikasi ke anggota | P0 |
| POST | `/api/groups/:id/meja/patokan-upload-url` | `mime, ukuran` | Anggota Grup; signed upload URL foto patokan ke bucket privat `patokan-meja` (JPG/PNG/WebP, maks. 2 MB) → `{ path, token }`; `path` dikirim sebagai `patokanFotoPath`. Tipe/ukuran salah → 422 | P0 |
| GET | `/api/meja/:id` | — | Detail Meja. Non-anggota Grup privat: alamat diganti area kecamatan. Saling blokir dengan Host/co-host → 404 `BLOCKED` | P0 |
| GET | `/api/meja/riwayat` | — | `RiwayatMeja` milik Host, co-host, atau peserta tercatat. Hanya status selesai dan dibatalkan, diurutkan dari waktu selesai atau jadwal mulai terbaru. Filter blokir mengikuti akses Review | P1 |
| PATCH | `/api/meja/:id` | field form, termasuk `materiRakIds` | Host/co-host; hanya saat status `terjadwal`. `materiRakIds` (P1) mengganti seluruh daftar materi; item harus dari Rak Grup yang sama | P0 |
| POST | `/api/meja/:id/cancel` | `alasan?` | Host; status → `dibatalkan`; notifikasi ke peserta | P0 |
| POST | `/api/meja/:id/join` | — | Gabung Meja. Grup privat: harus anggota. Publik: otomatis jadi anggota Grup. Pengguna yang dibekukan di Grup ini (anggota atau bukan) → 403 `FROZEN_IN_GROUP` | P0 |
| DELETE | `/api/meja/:id/join` | — | Batal gabung (sebelum check-in) | P0 |
| GET | `/api/meja/:id/qr` | — | Host/co-host; `{ token, berlakuSampai }`, token HMAC berganti tiap 60 detik | P0 |
| POST | `/api/meja/:id/checkin` | `token` atau `mode: mandiri` | Peserta memakai token QR. Mode mandiri hanya untuk Host/co-host ketika Meja sudah berjalan. Check-in mengikuti izin `POST /join`, termasuk pembekuan dan keanggotaan Grup | P0 |
| POST | `/api/meja/:id/clock` | `aksi: mulai\|berikutnya\|jeda\|lanjut\|selesai` | Host/co-host. Aksi `mulai` mencatat kehadiran orang yang menekan Mulai Meja. `berikutnya` membuka segmen berikutnya atau menyelesaikan Meja. Transisi tidak sah → 409. Respons `{ jam, segmen }` disiarkan lewat Realtime | P0 |
| POST | `/api/meja/:id/segmen` | `aktivitas, durasiRencanaMenit, catatan?` | Host/co-host; tambah satu segmen di akhir, boleh saat Meja berjalan | P0 |
| POST | `/api/meja/:id/segmen/:segmenId/lewati` | — | Host/co-host; hanya segmen berstatus `menunggu` | P0 |
| POST | `/api/meja/:id/leave` | — | Pulang duluan: isi `pulang_at`, hitung `durasi_detik`, buat `study_sessions` sumber Meja | P0 |
| DELETE | `/api/meja/:id/peserta/:userId` | — | Host mengeluarkan peserta | P0 |
| GET | `/api/meja/:id/review` | — | Hadir, rencana vs realisasi, rencana vs realita per segmen, total jam bersama, waktuku, catatan Host, kalimat peserta | P1 |
| PATCH | `/api/meja/:id/review` | `catatanHost` (Host) atau `kalimat` (peserta) | Hanya setelah status `selesai` | P1 |

## Challenge: konten segmen

Satu set endpoint untuk kelima Challenge (ADR-0015). `:segmenId` harus segmen Challenge; `aktivitas` di body harus sama dengan aktivitas segmen, jika tidak → 422 `SEGMENT_TYPE_MISMATCH`. Konten **terkunci** begitu Meja dimulai atau jam mulai rencana lewat → 409 `CONTENT_LOCKED`.

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/segmen/:segmenId/konten` | `mode=peserta` (opsional) | Host/co-host dapat membaca isi lengkap untuk mengelola. Mode peserta menerapkan aturan akses peserta pada pemanggil, termasuk saat Host ikut menjawab Kuis. Peserta yang sudah check-in bisa melihat segmen yang berjalan atau selesai dengan isi rahasia disaring | P0 |
| PUT | `/api/segmen/:segmenId/konten` | `SimpanKontenBody`: `{ aktivitas, sumber, kartu[] \| soal[] \| slide[] \| item[] \| pemantik[] }` | Host/co-host; mengganti seluruh konten segmen (dipakai untuk buat maupun edit) | P0 |
| POST | `/api/segmen/:segmenId/konten/generate` | `GenerateKontenBody`. Presentasi: `jumlahSlide?`, dengan mata pelajaran dan topik dari Meja. Bedah soal: `cara.mode = jawab` (kirim soal) atau `topik` | Host/co-host; mengembalikan **draf** (belum disimpan) untuk diedit lalu disimpan lewat PUT. Gagal → 503 `AI_UNAVAILABLE` | P1 |
| POST | `/api/segmen/:segmenId/tampilan` | `indeks` | Host/co-host; Next/Prev untuk segmen aktif Presentasi, Bedah soal, dan Diskusi yang berstatus `berjalan` (409 `SEGMENT_NOT_RUNNING`). Kontrol Presentasi tetap aktif saat jam Meja dijeda. Menyiarkan event `tampilan` | P0 |
| POST | `/api/segmen/:segmenId/bedah-soal/:itemId/buka` | — | Host/co-host; membuka jawaban satu soal saat segmen berjalan. Menyiarkan event `jawaban_dibuka` | P0 |
| POST | `/api/segmen/:segmenId/quiz/jawab` | `soalId, pilihan` | Peserta yang sudah check-in, saat segmen `berjalan`. Sekali per soal (409 `QUIZ_ALREADY_ANSWERED`); setelah ditutup → 409 `QUIZ_CLOSED`. Respons tidak memberi tahu benar/salah | P0 |
| GET | `/api/segmen/:segmenId/quiz/hasil` | — | Setelah segmen `selesai`/`dilewati`: skor tiap peserta, soal + kunci + pembahasan, jawabanku | P0 |

**Realtime (bukan REST):** klien berlangganan channel Broadcast `meja:<id>`. Server mengirim event `jam` (jam Meja + seluruh segmen) setiap aksi Host, `segmen` saat segmen dilewati/ditambah, serta `checkin`, `pulang`, `dikeluarkan`, `dibatalkan`, `quiz_progres` (jumlah peserta yang sudah menjawab semua soal), `tampilan` (Host pindah slide/soal/pemantik), dan `jawaban_dibuka` (jawaban Bedah soal dibuka). Event dikirim dari server dengan `supabaseAdmin.channel(...).send(...)` setelah transaksi Sequelize berhasil. Detik berjalan dihitung di klien dengan `src/contracts/clock.ts`.

## Peta/daftar, notifikasi, moderasi, AI & cron

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/discover/map` | `bounds (swLat,swLng,neLat,neLng)` atau `minatTeks` dan/atau `area`, `waktu`, `minat?` | `titik[]` per tempat dan `area[]` per kecamatan. Pencarian tanpa batas layar mencocokkan semua lokasi yang memenuhi `minatTeks` dan `area` yang dikirim. Alamat privat disaring sesuai izin. Perlu login | P0 |
| GET | `/api/discover/list` | `area` atau `minatTeks` atau pasangan `lat,lng`, `waktu`, `minat?`, `cursor?` | `{ data: KelompokGrup[], nextCursor }`, 10 Grup per halaman. `area` mencocokkan kecamatan, kota/kabupaten, atau provinsi. Dengan lat,lng urut jarak; tanpa lokasi urut waktu mulai. Privat: area + jarak kira-kira dari pusat kecamatan. Perlu login | P0 |
| GET | `/api/notifications` | `cursor` | Notifikasi sendiri, terbaru dulu, 20 per halaman: `{ data: Notifikasi[], nextCursor }` | P1 |
| GET | `/api/notifications/unread` | — | `{ jumlah }` notifikasi belum dibaca, untuk lonceng di header | P1 |
| PATCH | `/api/notifications/read` | `ids[]` (1–100) | Tandai dibaca; id milik orang lain diabaikan. `{ diperbarui }` | P1 |
| POST | `/api/blocks` | `userId` | Blokir | P0 |
| DELETE | `/api/blocks/:userId` | — | Buka blokir | P0 |
| POST | `/api/reports` | `grupId, targetJenis: user\|meja\|rak_item, targetId, alasan, detail?` | Anggota Grup; laporan baru berstatus `baru`, notifikasi ke Owner. Target harus milik/di dalam Grup itu. Melaporkan Owner → 422 `CANNOT_REPORT_OWNER` | P0 |
| GET | `/api/groups/:id/reports` | `status, cursor` | Hanya Owner Grup | P1 |
| POST | `/api/groups/:id/reports/:reportId/action` | `aksi: abaikan\|hapus_konten\|bekukan, catatan?` | Hanya Owner. `hapus_konten`: hapus item Rak / batalkan Meja. `bekukan`: buat `grup_pembekuan` 3 hari, keluarkan pengguna dari Meja Grup yang akan datang, dan tutup semua laporan terbuka yang langsung menargetkan pengguna tersebut di Grup ini. Laporan yang dipilih ikut ditutup | P1 |
| GET | `/api/groups/:id/pembekuan` | — | Hanya Owner; pembekuan yang masih aktif | P1 |
| DELETE | `/api/groups/:id/pembekuan/:userId` | — | Hanya Owner; batalkan pembekuan lebih awal | P1 |
| POST | `/api/ai/rundown` | `mapel, topik, durasiMenit, suasana?` | Saran segmen (aktivitas · durasi · catatan) untuk diedit Host | P2 |
| POST | `/api/ai/summary` | `mejaId` | Ringkasan materi untuk Review Meja | P2 |

**Tugas terjadwal:** fungsi SQL `tutup_meja_otomatis()` dijalankan `pg_cron` setiap menit di Supabase: menyelesaikan Meja yang sudah lewat 60 menit dari `selesai_rencana` (menutup segmen aktif dan mengisi waktu peserta yang belum pulang) dan membatalkan Meja tanpa check-in 30 menit setelah `mulai_rencana`.

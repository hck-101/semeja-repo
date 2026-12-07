# API Docs

Bentuk data persis tiap request/response, contoh JSON, dan kode error ada di [API Contract](api-contract.md) dan [`src/contracts/`](../src/contracts/index.ts).

## Konvensi

- **Base URL:** `/api` (Next.js Route Handlers di Vercel). Semua body dan respons berupa JSON.
- **Auth:** login/daftar lewat Supabase Auth di klien. Setiap request ke `/api` mengirim header `Authorization: Bearer <access_token>`; server memverifikasi token dengan Supabase.
- **Baca langsung vs API:** data yang aman dengan RLS (daftar topik sendiri, notifikasi, profil publik) boleh dibaca langsung dengan `supabase-js`. Semua aksi yang punya aturan bisnis (cek usia, izin Host, check-in, jam Meja, upload) wajib lewat `/api`.
- **Respons sukses:** `{ "data": ... }`. Daftar berhalaman: `{ "data": [...], "nextCursor": "..." }`.
- **Respons error:** `{ "error": { "code": "MEJA_NOT_STARTED", "message": "..." } }` dengan status 400 validasi, 401 belum login, 403 tidak berizin, 404 tidak ditemukan, 409 konflik status, 422 aturan bisnis dilanggar, 429 terlalu sering.
- **Waktu:** ISO 8601 UTC di API; ditampilkan dalam WIB di klien.
- **Prioritas** (kolom P) mengikuti [PRD](prd.md): P0/P1/P2.

## Akun, topik, sesi & statistik

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| POST | `/api/profile` | `nama, username, tanggal_lahir, pendidikan?, bio?, minat_ids[]` | Melengkapi profil setelah Supabase signUp. 422 jika usia < 18 atau username dipakai. Membuat topik awal dari minat | P0 |
| GET | `/api/me` | — | Profil sendiri + minat + Grup yang diikuti | P0 |
| PATCH | `/api/me` | `nama?, bio?, pendidikan?, minat_ids?` | Profil terbaru | P0 |
| GET | `/api/users/:username` | — | Profil publik (tanpa tanggal lahir). 404 jika saling blokir | P0 |
| GET | `/api/minat` | — | Daftar minat untuk form daftar | P0 |
| GET | `/api/topics` | — | Topik milik sendiri | P0 |
| POST | `/api/topics` | `nama, warna?` | Topik baru | P0 |
| PATCH / DELETE | `/api/topics/:id` | `nama?, warna?, urutan?` | Hanya pemilik | P0 |
| POST | `/api/sessions` | `topic_id, mode: pomodoro\|kustom, durasi_rencana_menit` | Mulai sesi solo; 409 jika masih ada sesi solo aktif | P0 |
| POST | `/api/sessions/:id/stop` | — | Menyimpan `selesai_at` dan `durasi_detik` | P0 |
| GET | `/api/sessions/active` | — | Sesi aktif (untuk memulihkan timer setelah refresh) | P0 |
| GET | `/api/stats` | `range=day\|week\|month, date` | Total, per topik, per hari, dipisah `solo` dan `meja` | P0 |

## Grup, anggota, Rak & leaderboard

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| POST | `/api/groups` | `nama, deskripsi?, foto?, visibilitas: publik\|privat` | Grup baru; pembuat jadi Owner; `invite_code` dibuat | P0 |
| GET | `/api/groups?mine=1` | — | Grup yang diikuti | P0 |
| GET | `/api/groups/:id` | — | Detail Grup + peran saya + Meja akan datang dan riwayat | P0 |
| PATCH | `/api/groups/:id` | `nama?, deskripsi?, foto?, visibilitas?` | Hanya Owner | P0 |
| POST | `/api/groups/:id/join` | — | Grup publik: langsung jadi anggota. Privat: 403, gunakan requests | P0 |
| POST | `/api/groups/join-by-code` | `code` | Gabung lewat link undangan (privat pun langsung masuk) | P0 |
| POST | `/api/groups/:id/requests` | `pesan` | Permintaan gabung Grup privat; notifikasi ke Owner | P0 |
| GET | `/api/groups/:id/requests` | `status=pending` | Hanya Owner | P0 |
| PATCH | `/api/groups/:id/requests/:reqId` | `status: diterima\|ditolak` | Hanya Owner; diterima → jadi anggota; notifikasi ke pemohon | P0 |
| GET | `/api/groups/:id/members` | — | Anggota + peran + izin buka Meja | P0 |
| POST | `/api/groups/:id/members` | `username` | Owner menambah anggota | P0 |
| PATCH | `/api/groups/:id/members/:userId` | `boleh_buka_meja: boolean` | Hanya Owner | P0 |
| DELETE | `/api/groups/:id/members/:userId` | — | Owner mengeluarkan anggota, atau anggota keluar sendiri | P0 |
| GET | `/api/groups/:id/rak` | — | Item Rak; hanya anggota | P1 |
| POST | `/api/groups/:id/rak` | `jenis: link, judul, url` | Tambah link (YouTube/Drive) | P1 |
| POST | `/api/groups/:id/rak/upload-url` | `nama_file, mime, ukuran` | Signed upload URL Supabase Storage; tolak > 10 MB atau tipe selain PDF/gambar/dokumen | P1 |
| POST | `/api/groups/:id/rak/file` | `judul, storage_path, ukuran, mime` | Mencatat file setelah upload selesai | P1 |
| DELETE | `/api/rak/:id` | — | Pengunggah atau Owner | P1 |
| GET | `/api/groups/:id/leaderboard` | `range=week\|all` | Ranking anggota dari waktu Meja grup ini; minggu = Senin–Minggu WIB | P1 |

## Tempat, Meja, check-in & jam Meja

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/places/autocomplete` | `q, sessionToken?, lat?, lng?` | Proxy Geoapify Address Autocomplete, dibatasi ke Indonesia; sessionToken opsional untuk kompatibilitas klien | P0 |
| POST | `/api/places/resolve` | `{ placeId, sessionToken? }` | Autentikasi, cek cache `tempat`, ambil Place Details bila perlu, geocode pusat kecamatan, simpan hasil dan kembalikan kategori/`isPublik` | P0 |
| POST | `/api/groups/:id/meja` | `mapel, topik, mulaiRencana, segmen[] (aktivitas, durasiRencanaMenit, catatan?), tempatId, patokanTeks?, patokanFotoPath?, suasana?, cohostId?, materiRakIds?` | Hanya Owner/anggota berizin. Pengguna yang dibekukan di Grup ini → 403 `FROZEN_IN_GROUP`. Server menghitung `selesaiRencana`. Grup publik + tempat tidak publik → 422. Notifikasi ke anggota | P0 |
| GET | `/api/meja/:id` | — | Detail Meja. Non-anggota Grup privat: alamat diganti area kecamatan | P0 |
| PATCH | `/api/meja/:id` | field form, termasuk `materiRakIds` | Host/co-host; hanya saat status `terjadwal`. `materiRakIds` (P1) mengganti seluruh daftar materi; item harus dari Rak Grup yang sama | P0 |
| POST | `/api/meja/:id/cancel` | `alasan?` | Host; status → `dibatalkan`; notifikasi ke peserta | P0 |
| POST | `/api/meja/:id/join` | — | Gabung Meja. Grup privat: harus anggota. Publik: otomatis jadi anggota Grup | P0 |
| DELETE | `/api/meja/:id/join` | — | Batal gabung (sebelum check-in) | P0 |
| GET | `/api/meja/:id/qr` | — | Host/co-host; `{ token, berlaku_sampai }`, token HMAC berganti tiap 60 detik | P0 |
| POST | `/api/meja/:id/checkin` | `token` | Token valid + Meja hari ini (terjadwal/berlangsung/istirahat) → isi `checkin_at`. Belum gabung → otomatis gabung | P0 |
| POST | `/api/meja/:id/clock` | `aksi: mulai\|berikutnya\|jeda\|lanjut\|selesai` | Host/co-host; `berikutnya` = Lanjut ke segmen berikutnya (di segmen terakhir = selesai). Transisi tidak sah → 409. Respons `{ jam, segmen }`, disiarkan lewat Supabase Realtime | P0 |
| POST | `/api/meja/:id/segmen` | `aktivitas, durasiRencanaMenit, catatan?` | Host/co-host; tambah satu segmen di akhir, boleh saat Meja berjalan | P0 |
| POST | `/api/meja/:id/segmen/:segmenId/lewati` | — | Host/co-host; hanya segmen berstatus `menunggu` | P0 |
| POST | `/api/meja/:id/leave` | — | Pulang duluan: isi `pulang_at`, hitung `durasi_detik`, buat `study_sessions` sumber Meja | P0 |
| DELETE | `/api/meja/:id/peserta/:userId` | — | Host mengeluarkan peserta | P0 |
| GET | `/api/meja/:id/review` | — | Hadir, rencana vs realisasi, rencana vs realita per segmen, total jam bersama, waktuku, catatan Host, kalimat peserta | P1 |
| PATCH | `/api/meja/:id/review` | `catatanHost` (Host) atau `kalimat` (peserta) | Hanya setelah status `selesai` | P1 |

## Challenge: Flashcard & Quiz

`:segmenId` harus segmen dengan aktivitas yang sesuai; jika tidak → 422 `SEGMENT_TYPE_MISMATCH`. Mengubah isi segmen yang sudah mulai → 409 `CONTENT_LOCKED`.

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/segmen/:segmenId/flashcards` | — | Kartu set ini; peserta Meja dan Host | P0 |
| POST | `/api/segmen/:segmenId/flashcards` | `kartu[]: { depan, belakang }` (1–50) | Host/co-host; simpan set manual. 409 `CONTENT_LOCKED` jika set sudah ada (hapus dulu) atau segmen sudah mulai. Tidak ada endpoint edit | P0 |
| DELETE | `/api/segmen/:segmenId/flashcards` | — | Host/co-host; hapus seluruh set, hanya saat segmen `menunggu` | P0 |
| POST | `/api/segmen/:segmenId/flashcards/generate` | `topik, jumlah` (5–30) | Host/co-host; AI membuat set dan langsung menyimpannya sebagai final (sumber `ai`). Aturan sama dengan POST manual | P1 |
| GET | `/api/segmen/:segmenId/quiz` | — | Host/co-host: soal lengkap + kunci. Peserta: soal tanpa kunci saat segmen `berjalan`, plus jawabanku; 403 sebelum segmen mulai | P0 |
| PUT | `/api/segmen/:segmenId/quiz` | `soal[]: { pertanyaan, pilihan[2–4], jawabanBenar, pembahasan? }` (1–30) | Host/co-host; mengganti seluruh soal. Hanya saat segmen `menunggu` | P0 |
| POST | `/api/segmen/:segmenId/quiz/generate` | `topik, jumlah` (5–20) | Host/co-host; AI mengembalikan **draf** soal (belum disimpan) untuk diedit Host, lalu disimpan lewat PUT | P1 |
| POST | `/api/segmen/:segmenId/quiz/jawab` | `soalId, pilihan` | Peserta yang sudah check-in, saat segmen `berjalan`. Sekali per soal (409 `QUIZ_ALREADY_ANSWERED`); setelah ditutup → 409 `QUIZ_CLOSED`. Respons tidak memberi tahu benar/salah | P0 |
| GET | `/api/segmen/:segmenId/quiz/hasil` | — | Setelah segmen `selesai`: skor tiap peserta, soal + kunci + pembahasan, jawabanku | P0 |

**Realtime (bukan REST):** klien berlangganan channel Broadcast `meja:<id>`. Server mengirim event `jam` (jam Meja + seluruh segmen) setiap aksi Host, `segmen` saat segmen dilewati/ditambah, serta `checkin`, `pulang`, `dikeluarkan`, `dibatalkan`, dan `quiz_progres` (jumlah peserta yang sudah menjawab semua soal). Detik berjalan dihitung di klien dengan `src/contracts/clock.ts`.

## Peta/daftar, notifikasi, moderasi, AI & cron

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/discover/map` | `swLat, swLng, neLat, neLng, waktu=sekarang\|hari_ini\|minggu_ini, minat?` (ID minat dipisah koma) | `{ titik[], area[] }`; titik membawa lokasi persis, area privat hanya membawa pusat kecamatan. Meja dari pengguna yang saling memblokir disaring | P0 |
| GET | `/api/discover/list` | `area? \| lat,lng, waktu, minat?, cursor` | Meja dikelompokkan per Grup, urut jarak; privat: area + jarak kira-kira dari pusat kecamatan | P0 |
| GET | `/api/notifications` | `cursor` | Notifikasi sendiri, terbaru dulu | P1 |
| PATCH | `/api/notifications/read` | `ids[]` | Tandai dibaca | P1 |
| POST | `/api/blocks` | `user_id` | Blokir | P0 |
| DELETE | `/api/blocks/:userId` | — | Buka blokir | P0 |
| POST | `/api/reports` | `grupId, targetJenis: user\|meja\|rak_item, targetId, alasan, detail?` | Anggota Grup; laporan baru berstatus `baru`, notifikasi ke Owner. Target harus milik/di dalam Grup itu. Melaporkan Owner → 422 `CANNOT_REPORT_OWNER` | P0 |
| GET | `/api/groups/:id/reports` | `status, cursor` | Hanya Owner Grup | P1 |
| POST | `/api/groups/:id/reports/:reportId/action` | `aksi: abaikan\|hapus_konten\|bekukan, catatan?` | Hanya Owner. `hapus_konten`: hapus item Rak / batalkan Meja. `bekukan`: buat `grup_pembekuan` 3 hari untuk pengguna terlapor (atau pembuat konten) dan keluarkan dari Meja Grup yang akan datang. Menutup laporan | P1 |
| GET | `/api/groups/:id/pembekuan` | — | Hanya Owner; pembekuan yang masih aktif | P1 |
| DELETE | `/api/groups/:id/pembekuan/:userId` | — | Hanya Owner; batalkan pembekuan lebih awal | P1 |
| POST | `/api/ai/rundown` | `mapel, topik, durasiMenit, suasana?` | Saran segmen (aktivitas · durasi · catatan) untuk diedit Host | P2 |
| POST | `/api/ai/summary` | `meja_id` | Ringkasan materi untuk Review Meja | P2 |

**Tugas terjadwal:** fungsi SQL `tutup_meja_otomatis()` dijalankan `pg_cron` setiap menit di Supabase: menyelesaikan Meja yang sudah lewat 60 menit dari `selesai_rencana` (menutup segmen aktif dan mengisi waktu peserta yang belum pulang) dan membatalkan Meja tanpa check-in 30 menit setelah `mulai_rencana`.

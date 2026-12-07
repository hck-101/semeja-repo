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
| POST | `/api/groups/:id/meja` | `mapel, topik, mulaiRencana, segmen[] (aktivitas, durasiRencanaMenit, catatan?), tempatId, patokanTeks?, patokanFotoPath?, suasana?, cohostId?` | Hanya Owner/anggota berizin. Server menghitung `selesaiRencana`. Grup publik + tempat tidak publik → 422. Notifikasi ke anggota | P0 |
| GET | `/api/meja/:id` | — | Detail Meja. Non-anggota Grup privat: alamat diganti area kecamatan | P0 |
| PATCH | `/api/meja/:id` | field form | Host/co-host; hanya saat status `terjadwal` | P0 |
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
| PATCH | `/api/meja/:id/review` | `catatan_host` (Host) atau `kalimat` (peserta) | Hanya setelah status `selesai` | P1 |

**Realtime (bukan REST):** klien berlangganan channel Broadcast `meja:<id>`. Server mengirim event `jam` (jam Meja + seluruh segmen) setiap aksi Host, `segmen` saat segmen dilewati/ditambah, serta `checkin`, `pulang`, `dikeluarkan`, `dibatalkan`. Detik berjalan dihitung di klien dengan `src/contracts/clock.ts`.

## Peta/daftar, notifikasi, moderasi, admin, AI & cron

| Method | Endpoint | Body / query | Respons & aturan | P |
| --- | --- | --- | --- | --- |
| GET | `/api/discover/map` | `bounds (swLat,swLng,neLat,neLng), waktu=sekarang\|hari_ini\|minggu_ini, minat?` | `points[]` per tempat (Meja publik) + `areas[]` per kecamatan (Meja privat, pusat kecamatan, jumlah Meja). Pengguna yang diblokir disaring | P0 |
| GET | `/api/discover/list` | `area? \| lat,lng, waktu, minat?, cursor` | Meja dikelompokkan per Grup, urut jarak; privat: area + jarak kira-kira dari pusat kecamatan | P0 |
| GET | `/api/notifications` | `cursor` | Notifikasi sendiri, terbaru dulu | P1 |
| PATCH | `/api/notifications/read` | `ids[]` | Tandai dibaca | P1 |
| POST | `/api/blocks` | `user_id` | Blokir | P0 |
| DELETE | `/api/blocks/:userId` | — | Buka blokir | P0 |
| POST | `/api/reports` | `target_jenis: user\|grup\|meja\|rak_item, target_id, alasan, detail?` | Laporan baru; status `baru` | P0 |
| GET | `/api/admin/reports` | `status, cursor` | Hanya admin | P1 |
| POST | `/api/admin/reports/:id/action` | `aksi: bekukan_akun\|hapus_konten\|abaikan, catatan?` | Hanya admin; menutup laporan | P1 |
| POST | `/api/ai/rundown` | `mapel, topik, durasi_menit, suasana?` | Saran rundown (baris jam · aktivitas · catatan) untuk diedit Host | P2 |
| POST | `/api/ai/flashcards` | `meja_id, storage_path` (PDF) | Membuat flashcard Meja untuk diedit Host | P2 |
| POST | `/api/ai/summary` | `meja_id` | Ringkasan materi untuk Review Meja | P2 |

**Tugas terjadwal:** fungsi SQL `tutup_meja_otomatis()` dijalankan `pg_cron` setiap menit di Supabase: menyelesaikan Meja yang sudah lewat 60 menit dari `selesai_rencana` (menutup segmen aktif dan mengisi waktu peserta yang belum pulang) dan membatalkan Meja tanpa check-in 30 menit setelah `mulai_rencana`.

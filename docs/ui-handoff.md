# Serah terima UI Semeja

Pratinjau UI checkpoint 1–7 tersedia di branch `feat/ui-timer-profile`. Tampilan memakai tema retro dengan navigasi bawah pada HP dan sidebar pada desktop. Rute Akun ada di `/masuk` dan `/daftar`. Rute utama tetap bisa dibuka langsung untuk pengujian.

## Menjalankan pratinjau

Jalankan dari folder aplikasi `semeja/` di worktree branch UI.

```powershell
npm.cmd ci
npm.cmd run dev -- --port 3001
```

Buka `http://localhost:3001`. Gunakan data contoh di form akun. Pratinjau menyimpan perubahan di state React dalam satu tab. Memuat ulang aplikasi mengembalikan fixture awal. Simulasi QR memakai aset lokal dan tombol simulasi. Build Next.js mengambil font Google melalui `next/font`.

## Pemetaan integrasi

| Dev | Layar dan sumber pratinjau | Aksi yang perlu disambungkan |
| --- | --- | --- |
| 1 | `(akun)/account-forms.tsx` untuk Akun. `(tabs)/_study/study-preview.tsx` dan `preview-data.ts` untuk Timer, Topik dan Profil. `_meja/meja-review-preview.tsx` mengambil ringkasan dari `review-meja-data.ts`. | Hubungkan Supabase Auth dan profil awal ke `/api/profile`, daftar minat ke `/api/minat`, lalu profil ke `/api/me`. Sambungkan CRUD Topik ke `/api/topics`, mulai dan akhiri sesi Solo ke `/api/sessions` beserta pemulihan sesi aktif, dan durasi ke `/api/stats`. Isi Review melalui GET/PATCH `/api/meja/:id/review`. Tampilkan durasi Meja dari sesi yang dicatat Dev 3. |
| 2 | `(tabs)/grup/_ui/group-preview.tsx` dan `group-data.ts` mengelola daftar, peran dan state Grup. `group-owner-panels.tsx` dan `group-content-panels.tsx` memuat anggota, permintaan, moderasi, Rak, dan leaderboard. | Sambungkan detail Grup, kode undangan, permintaan dan izin Host ke `/api/groups`. Sambungkan Rak ke endpoint daftar dan unggah bertanda tangan, leaderboard ke endpoint Grup, dan panel Owner ke laporan dan pembekuan. Berikan status keanggotaan, izin Host, dan pembekuan untuk form Meja dan Peta. |
| 3 | `(tabs)/grup/_ui/buka-meja-form.tsx`, `(tabs)/meja/[id]/meja-preview.tsx`, serta `_meja/meja-preview-store.tsx`, `jalankan-meja.ts`, `rundown-meja-preview.tsx`, dan `qr-preview.tsx`. Data terbit dan rundown contoh dipakai juga oleh Peta dan riwayat. | Ganti publish lokal dengan `POST /api/groups/:id/meja`. Hubungkan detail, join, batal gabung, QR Host, check-in, jam, lewati/tambah segmen, pulang dan pembatalan ke endpoint Meja. Pasang pemindai, QR kedaluwarsa, dan langganan `meja:<id>`. Waktu UI menggunakan `src/contracts/clock.ts`. Simpan riwayat, catatan Host, dan durasi peserta agar dimuat Review dan statistik. |
| 4 | `(tabs)/peta/peta-preview.tsx`, `peta-contoh.ts`, dan `components/discover/` menampilkan Leaflet dengan titik contoh. Pencarian lokasi ada di `grup/_ui/buka-meja-pilihan.tsx`. `_notifikasi/notifikasi-preview.tsx` memakai entri contoh dan perubahan publish/batal. | Ganti fixture dengan `/api/discover/map`, `/api/discover/list` dan `/api/places/autocomplete` serta `/api/places/resolve`. Gunakan koordinat, batas peta dan jarak dari hasil API, termasuk pembatasan lokasi privat. Sambungkan inbox ke GET `/api/notifications` dan PATCH `/api/notifications/read`, pengiriman per penerima dan tautan tujuan dari server. |
| 5 | `(tabs)/_meja/flashcard-preview.tsx`, `quiz-meja-preview.tsx`, dan `quiz-meja-data.ts` menyediakan flashcard contoh, editor soal, jawaban, serta skor dan pembahasan. | Sambungkan kumpulan kartu, editor, jawaban, dan skor ke endpoint `/api/segmen/:segmenId`. Isi kartu asli, alur simpan set manual, dan penguncian konten dari server. Kirim ke peserta hanya payload soal tanpa kunci sebelum hasil dibuka. Sambungkan autentikasi/RLS bersama dan titik masuk blokir serta lapor yang masih perlu ditambahkan pada profil publik, Meja, anggota, dan Rak menurut kontrak moderasi. |

Kontrak sumber ada di [docs/api.md](api.md), [docs/api-contract.md](api-contract.md), dan `semeja/src/contracts/`. Akses di UI mengikuti state contoh. Validasi izin, privasi serta aturan jawaban harus tetap ditegakkan oleh server saat integrasi.

## Alur yang bisa dicoba

- **Akun** → `/daftar` → periksa validasi usia dan minat → masuk ke Timer. Tombol **Pratinjau akun** di Profil membuka form Masuk.
- **Host** → Grup → English Club Jaksel → **+ Buka Meja** → pilih tempat, isi jadwal, tambah segmen Quiz → terbitkan → buka rundown Host → **Siapkan Quiz** dan simpan → mulai Meja.
- **Peserta** → Peta atau Daftar → Meja publik → gabung → check-in QR demo. Dari rundown Host, **Lihat sebagai peserta** mencoba tampilan peserta pada sesi yang sama.
- **Quiz dan Review** → jawab Quiz pada tampilan peserta → kembali ke Host → lanjut atau selesaikan Meja → cek hasil, catatan Host, refleksi dan Riwayat.
- **Notifikasi** → ikon lonceng → buka Meja atau riwayat pembatalan → cek filter **Belum dibaca** dan aksi **Tandai semua dibaca**. Contoh permintaan keanggotaan membuka tab Grup.

## Hasil QA Checkpoint UI 8

- `npm.cmd run lint`, `npm.cmd run build`, dan `git diff --check` lulus.
- Microsoft Edge dengan emulasi HP, tablet, dan desktop menguji 10 rute pada lebar 320, 390, 768, 959, 960 dan 1440 piksel. Halaman berpindah ke sidebar mulai 960 piksel dan tidak meluap horizontal pada ukuran yang diuji.
- Uji interaksi mencakup akun dan validasi, Pomodoro dan timer kustom, tambah/ubah/hapus topik, pilihan periode statistik, izin anggota dan moderasi Owner, serta permintaan Grup privat.
- Uji Meja mencakup filter Peta, lokasi privat, publish, foto patokan, rundown Host/peserta, QR, jeda, lewati dan tambah segmen, flashcard, pulang duluan dan pembatalan. Hasil Quiz, catatan Host, refleksi, dan riwayat diperiksa setelah sesi ditutup.
- Uji Notifikasi mencakup membuka target, filter belum dibaca, tandai semua dibaca, dan kabar dari publish serta pembatalan. Uji tablet mencakup sentuhan pada Peta dan Grup serta tautan lewati navigasi via keyboard.
- Uji browser pratinjau tidak mengirim permintaan ke endpoint API aplikasi. Integrasi layanan nyata dan QA perangkat fisik menjadi pekerjaan lanjutan tim.

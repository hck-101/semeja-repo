-- =============================================================================
-- Migrasi Dev 3 · Skema Meja
-- =============================================================================
-- Membuat enum dan tiga tabel inti fitur Meja:
--   1. meja          : satu sesi belajar bareng di dalam Grup (+ status jam Meja)
--   2. meja_segmen   : rundown Meja, satu baris per segmen (ADR-0010)
--   3. meja_peserta  : siapa yang gabung, check-in, dan pulang
--
-- Sumber: docs/erd.md, docs/adr/0004, 0006, 0010, src/contracts/meja.ts & clock.ts.
--
-- Bergantung pada tabel milik dev lain yang harus sudah ada lebih dulu
-- (migrasi mereka harus bertimestamp lebih awal dari file ini):
--   - profiles (Dev 1)  -> host, co-host, peserta
--   - grup     (Dev 2)  -> Grup tempat Meja dibuka
--   - tempat   (Dev 4)  -> lokasi Meja (cache Google Places)
--
-- Index, CHECK constraint, dan RLS sengaja dipisah ke migrasi berikutnya
-- (langkah 1.3 dan 1.4) supaya tiap file punya satu tujuan.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Ekstensi
-- -----------------------------------------------------------------------------
-- pgcrypto menyediakan gen_random_bytes() untuk membuat qr_secret yang acak.
-- Di Supabase ekstensi dipasang di schema "extensions", jadi pemanggilannya
-- ditulis lengkap: extensions.gen_random_bytes(...).
create extension if not exists pgcrypto with schema extensions;


-- -----------------------------------------------------------------------------
-- Enum
-- -----------------------------------------------------------------------------
-- Nilainya HARUS sama persis dengan src/contracts/enums.ts, karena server
-- mengirim string ini apa adanya ke klien dan clock.ts membandingkannya.

-- Status Meja secara keseluruhan.
--   terjadwal   : sudah dibuka Host, belum dimulai
--   berlangsung : sedang di segmen belajar
--   istirahat   : sedang di segmen ber-aktivitas "istirahat" (terencana)
--   jeda        : Host menekan Jeda (istirahat mendadak di luar rundown)
--   selesai     : Host menekan Selesai / Lanjut di segmen terakhir / pg_cron
--   dibatalkan  : Host membatalkan / 30 menit tanpa check-in
create type public.status_meja as enum (
  'terjadwal',
  'berlangsung',
  'istirahat',
  'jeda',
  'selesai',
  'dibatalkan'
);

-- Status satu segmen rundown.
--   menunggu : belum dijalankan
--   berjalan : segmen yang sedang aktif (hanya boleh satu per Meja)
--   selesai  : sudah dijalankan, punya mulai_at dan selesai_at
--   dilewati : Host melewatinya sebelum sempat dimulai
create type public.status_segmen as enum (
  'menunggu',
  'berjalan',
  'selesai',
  'dilewati'
);

-- Label aktivitas segmen. Hanya penanda; kegiatannya dilakukan di lokasi.
-- "istirahat" spesial: waktunya tidak dihitung sebagai waktu belajar.
create type public.aktivitas_rundown as enum (
  'belajar_mandiri',
  'flashcard',
  'quiz',
  'challenge',
  'bedah_soal',
  'presentasi',
  'diskusi',
  'debat',
  'istirahat'
);


-- -----------------------------------------------------------------------------
-- Tabel: meja
-- -----------------------------------------------------------------------------
-- Satu baris = satu Meja. Selain data form Buka Meja, tabel ini juga menyimpan
-- "status jam Meja" dalam bentuk TIMESTAMP, bukan detik berjalan (ADR-0004).
-- Detik dihitung di klien/server dengan detikMeja() di clock.ts:
--   detik = (selesai_at atau now) - jam_mulai_at - total_istirahat_detik
--           - istirahat yang sedang berjalan (now - istirahat_sejak)
create table public.meja (
  id                    uuid primary key default gen_random_uuid(),

  -- ---- Relasi ----
  -- Setiap Meja wajib berada di dalam Grup. Grup dihapus -> Mejanya ikut hilang.
  grup_id               uuid not null references public.grup (id) on delete cascade,
  -- Host = Owner atau anggota yang punya izin buka Meja.
  host_id               uuid not null references public.profiles (id) on delete cascade,
  -- Co-host opsional: boleh menampilkan QR dan menjalankan jam Meja.
  -- Jika akun co-host hilang, Meja tetap ada, co-host dikosongkan.
  cohost_id             uuid references public.profiles (id) on delete set null,
  -- Lokasi dari tabel tempat (Dev 4). RESTRICT: tempat yang masih dipakai
  -- Meja tidak boleh dihapus.
  tempat_id             uuid not null references public.tempat (id) on delete restrict,

  -- ---- Isi form Buka Meja ----
  mapel                 text not null,          -- mata pelajaran, misal "Biologi"
  topik                 text not null,          -- misal "Sistem rangka dan otot"
  mulai_rencana         timestamptz not null,   -- tanggal & jam mulai yang diisi Host
  -- Dihitung SERVER: mulai_rencana + total durasi_rencana_menit semua segmen.
  -- Dipakai peta/daftar, dan oleh pg_cron (selesai otomatis 60 menit setelahnya).
  selesai_rencana       timestamptz not null,
  patokan_teks          text,                   -- "meja panjang dekat jendela, lt. 2"
  patokan_foto_path     text,                   -- path file di Supabase Storage
  suasana               text,                   -- "tenang", "diskusi aktif", dst.

  -- ---- Status jam Meja (ADR-0004, ADR-0010) ----
  -- Kolom-kolom ini = StatusJam di clock.ts, diubah HANYA lewat terapkanAksi().
  status                public.status_meja not null default 'terjadwal',
  -- Kapan Host menekan Mulai. Null selama Meja masih terjadwal.
  jam_mulai_at          timestamptz,
  -- Terisi selama status = istirahat atau jeda; null jika tidak sedang istirahat.
  istirahat_sejak       timestamptz,
  -- Akumulasi detik segmen Istirahat + semua Jeda yang SUDAH berakhir.
  total_istirahat_detik integer not null default 0,
  -- Segmen yang sedang berjalan. FK-nya ditambahkan di bawah setelah tabel
  -- meja_segmen dibuat (dua tabel ini saling merujuk).
  segmen_aktif_id       uuid,
  -- Kapan Meja selesai (oleh Host atau pg_cron). Null jika belum selesai.
  selesai_at            timestamptz,

  -- ---- Pembatalan & review ----
  alasan_batal          text,                   -- opsional, diisi saat Host membatalkan
  catatan_host          text,                   -- catatan Host di Review Meja (P1)

  -- ---- Check-in QR (ADR-0006) ----
  -- Rahasia per Meja untuk membuat token QR:
  --   token = HMAC(qr_secret, meja_id + jendela 60 detik)
  -- 32 byte acak dalam bentuk hex. Tidak pernah dikirim ke klien.
  qr_secret             text not null default encode(extensions.gen_random_bytes(32), 'hex'),

  created_at            timestamptz not null default now()
);


-- -----------------------------------------------------------------------------
-- Tabel: meja_segmen
-- -----------------------------------------------------------------------------
-- Rundown Meja: urutan segmen "aktivitas · durasi rencana · catatan".
-- Meja tanpa rundown tetap punya 1 segmen "belajar_mandiri".
-- Kolom mulai_at/selesai_at/jeda_detik diisi saat Meja berjalan, dan dipakai
-- detikSegmen() untuk timer segmen serta grafik "rencana vs realita" di Review.
create table public.meja_segmen (
  id                    uuid primary key default gen_random_uuid(),
  -- Meja dihapus -> seluruh rundown-nya ikut terhapus.
  meja_id               uuid not null references public.meja (id) on delete cascade,
  -- Posisi segmen, mulai dari 1. Segmen tambahan saat Meja berjalan
  -- mendapat urutan terakhir + 1.
  urutan                integer not null,
  aktivitas             public.aktivitas_rundown not null,
  catatan               text,                   -- catatan singkat Host untuk segmen ini
  durasi_rencana_menit  integer not null,       -- 5–240 menit (divalidasi zod + CHECK di 1.3)

  -- ---- Realisasi (diisi oleh terapkanAksi) ----
  status                public.status_segmen not null default 'menunggu',
  mulai_at              timestamptz,            -- kapan segmen ini mulai berjalan
  selesai_at            timestamptz,            -- kapan Host pindah dari segmen ini
  -- Total Jeda yang terjadi DI DALAM segmen ini; dikurangkan dari realita segmen.
  jeda_detik            integer not null default 0,

  created_at            timestamptz not null default now()
);

-- Sekarang meja_segmen sudah ada, tambahkan FK meja.segmen_aktif_id.
-- ON DELETE SET NULL: jika segmen terhapus, Meja tidak ikut terhapus.
alter table public.meja
  add constraint meja_segmen_aktif_id_fkey
  foreign key (segmen_aktif_id) references public.meja_segmen (id) on delete set null;


-- -----------------------------------------------------------------------------
-- Tabel: meja_peserta
-- -----------------------------------------------------------------------------
-- Satu baris = satu orang di satu Meja. Siklus hidupnya:
--   Gabung Meja  -> baris dibuat (gabung_at)
--   Scan QR      -> checkin_at + meja_detik_saat_checkin terisi
--   Pulang/selesai -> pulang_at + durasi_detik terisi
-- Peserta yang dikeluarkan Host / batal gabung -> barisnya dihapus.
create table public.meja_peserta (
  meja_id                 uuid not null references public.meja (id) on delete cascade,
  profile_id              uuid not null references public.profiles (id) on delete cascade,

  -- Kapan menekan Gabung Meja (RSVP). Check-in tanpa gabung = gabung otomatis.
  gabung_at               timestamptz not null default now(),

  -- ---- Kehadiran ----
  -- Kapan scan QR Host berhasil. Null = belum datang.
  checkin_at              timestamptz,
  -- Nilai detikMeja() pada saat check-in (0 jika Meja belum dimulai).
  -- Kunci rumus waktu peserta: detikPeserta = detikMeja saat pulang - nilai ini,
  -- sehingga istirahat SEBELUM peserta datang tidak ikut memotong waktunya.
  meja_detik_saat_checkin integer,

  -- ---- Selesai ----
  -- Kapan menekan Pulang duluan, atau kapan Meja selesai.
  pulang_at               timestamptz,
  -- Waktu belajar final peserta (detik). Sumber study_sessions sumber "meja",
  -- statistik pribadi (Dev 1) dan leaderboard Grup (Dev 2).
  durasi_detik            integer,

  -- Satu kalimat pemahaman peserta di Review Meja (P1).
  kalimat                 text,

  created_at              timestamptz not null default now(),

  -- Satu orang hanya bisa tercatat sekali per Meja.
  primary key (meja_id, profile_id)
);

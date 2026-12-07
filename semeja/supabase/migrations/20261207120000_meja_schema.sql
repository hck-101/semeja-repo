-- Dev 3 · Skema Meja: enum, meja, meja_segmen, meja_peserta
-- Butuh tabel profiles, grup, dan tempat dari migrasi yang lebih awal

-- Untuk gen_random_bytes() pembuat qr_secret
create extension if not exists pgcrypto with schema extensions;


-- ---------- Enum (harus sama persis dengan src/contracts/enums.ts) ----------

create type public.status_meja as enum (
  'terjadwal',
  'berlangsung',
  'istirahat',
  'jeda',
  'selesai',
  'dibatalkan'
);

create type public.status_segmen as enum (
  'menunggu',
  'berjalan',
  'selesai',
  'dilewati'
);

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


-- ---------- meja ----------

create table public.meja (
  id                    uuid primary key default gen_random_uuid(),

  -- Relasi
  grup_id               uuid not null references public.grup (id) on delete cascade,
  host_id               uuid not null references public.profiles (id) on delete cascade,
  cohost_id             uuid references public.profiles (id) on delete set null,
  tempat_id             uuid not null references public.tempat (id) on delete restrict,

  -- Isi form Buka Meja (selesai_rencana dihitung server dari total durasi segmen)
  mapel                 text not null,
  topik                 text not null,
  mulai_rencana         timestamptz not null,
  selesai_rencana       timestamptz not null,
  patokan_teks          text,
  patokan_foto_path     text,
  suasana               text,

  -- Status jam Meja = StatusJam di clock.ts, diubah hanya lewat terapkanAksi()
  status                public.status_meja not null default 'terjadwal',
  jam_mulai_at          timestamptz,
  istirahat_sejak       timestamptz,
  total_istirahat_detik integer not null default 0,
  segmen_aktif_id       uuid,
  selesai_at            timestamptz,

  -- Pembatalan dan review
  alasan_batal          text,
  catatan_host          text,

  -- Rahasia HMAC token QR check-in, tidak pernah dikirim ke klien
  qr_secret             text not null default encode(extensions.gen_random_bytes(32), 'hex'),

  created_at            timestamptz not null default now()
);


-- ---------- meja_segmen ----------

create table public.meja_segmen (
  id                    uuid primary key default gen_random_uuid(),
  meja_id               uuid not null references public.meja (id) on delete cascade,
  urutan                integer not null,
  aktivitas             public.aktivitas_rundown not null,
  catatan               text,
  durasi_rencana_menit  integer not null,

  -- Realisasi segmen, diisi terapkanAksi() saat Meja berjalan
  status                public.status_segmen not null default 'menunggu',
  mulai_at              timestamptz,
  selesai_at            timestamptz,
  jeda_detik            integer not null default 0,

  created_at            timestamptz not null default now()
);

-- FK ditambahkan belakangan karena meja dan meja_segmen saling merujuk
alter table public.meja
  add constraint meja_segmen_aktif_id_fkey
  foreign key (segmen_aktif_id) references public.meja_segmen (id) on delete set null;


-- ---------- meja_peserta ----------

create table public.meja_peserta (
  meja_id                 uuid not null references public.meja (id) on delete cascade,
  profile_id              uuid not null references public.profiles (id) on delete cascade,
  gabung_at               timestamptz not null default now(),

  -- Check-in QR; meja_detik_saat_checkin = detikMeja() saat scan
  checkin_at              timestamptz,
  meja_detik_saat_checkin integer,

  -- Pulang duluan atau Meja selesai; durasi_detik = waktu belajar final peserta
  pulang_at               timestamptz,
  durasi_detik            integer,

  -- Satu kalimat pemahaman di Review Meja (P1)
  kalimat                 text,

  created_at              timestamptz not null default now(),

  primary key (meja_id, profile_id)
);

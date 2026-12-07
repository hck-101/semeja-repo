-- Dev 3 · Constraint dan index tabel Meja

-- ---------- meja ----------

-- Jam selesai rencana harus setelah jam mulai rencana
alter table public.meja
  add constraint meja_rencana_valid check (selesai_rencana > mulai_rencana);

-- Host tidak boleh menjadi co-host dirinya sendiri
alter table public.meja
  add constraint meja_cohost_bukan_host check (cohost_id is null or cohost_id <> host_id);

-- Akumulasi istirahat tidak boleh negatif
alter table public.meja
  add constraint meja_istirahat_tidak_negatif check (total_istirahat_detik >= 0);

-- Meja tidak bisa selesai sebelum dimulai
alter table public.meja
  add constraint meja_selesai_setelah_mulai check (selesai_at is null or jam_mulai_at is null or selesai_at >= jam_mulai_at);

-- Kolom jam harus cocok dengan status (sama dengan hasil terapkanAksi di clock.ts)
alter table public.meja
  add constraint meja_jam_konsisten check (
    case status
      when 'terjadwal'   then jam_mulai_at is null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is null
      when 'berlangsung' then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is null and segmen_aktif_id is not null
      when 'istirahat'   then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
      when 'jeda'        then jam_mulai_at is not null and selesai_at is null and istirahat_sejak is not null and segmen_aktif_id is not null
      when 'selesai'     then selesai_at is not null and istirahat_sejak is null and segmen_aktif_id is null
      when 'dibatalkan'  then istirahat_sejak is null and segmen_aktif_id is null
    end
  );

-- Halaman Grup: daftar Meja akan datang dan riwayat
create index meja_grup_mulai_idx on public.meja (grup_id, mulai_rencana desc);

-- Peta, daftar, dan pg_cron: hanya Meja yang masih aktif
create index meja_aktif_mulai_idx on public.meja (mulai_rencana)
  where status in ('terjadwal', 'berlangsung', 'istirahat', 'jeda');

-- Peta: Meja dikelompokkan per tempat
create index meja_tempat_idx on public.meja (tempat_id);

-- Cek "saya Host/co-host" dan riwayat Meja yang pernah dibuka
create index meja_host_idx on public.meja (host_id);
create index meja_cohost_idx on public.meja (cohost_id) where cohost_id is not null;


-- ---------- meja_segmen ----------

-- Durasi segmen 5–240 menit (sama dengan SegmenRencana di meja.ts)
alter table public.meja_segmen
  add constraint segmen_durasi_valid check (durasi_rencana_menit between 5 and 240);

-- Urutan dimulai dari 1
alter table public.meja_segmen
  add constraint segmen_urutan_positif check (urutan >= 1);

-- Total jeda dalam segmen tidak boleh negatif
alter table public.meja_segmen
  add constraint segmen_jeda_tidak_negatif check (jeda_detik >= 0);

-- Kolom waktu harus cocok dengan status segmen
alter table public.meja_segmen
  add constraint segmen_waktu_konsisten check (
    case status
      when 'menunggu' then mulai_at is null and selesai_at is null
      when 'berjalan' then mulai_at is not null and selesai_at is null
      when 'selesai'  then mulai_at is not null and selesai_at is not null and selesai_at >= mulai_at
      when 'dilewati' then mulai_at is null and selesai_at is null
    end
  );

-- Urutan tidak boleh kembar dalam satu Meja (sekaligus index untuk ambil rundown)
alter table public.meja_segmen
  add constraint segmen_urutan_unik unique (meja_id, urutan);

-- Hanya boleh satu segmen berjalan per Meja
create unique index segmen_satu_berjalan_idx on public.meja_segmen (meja_id)
  where status = 'berjalan';


-- ---------- meja_peserta ----------

-- Angka detik peserta tidak boleh negatif
alter table public.meja_peserta
  add constraint peserta_detik_tidak_negatif check (
    (meja_detik_saat_checkin is null or meja_detik_saat_checkin >= 0)
    and (durasi_detik is null or durasi_detik >= 0)
  );

-- checkin_at dan meja_detik_saat_checkin selalu terisi bersamaan
alter table public.meja_peserta
  add constraint peserta_checkin_lengkap check ((checkin_at is null) = (meja_detik_saat_checkin is null));

-- Hanya peserta yang sudah check-in yang bisa pulang, dan pulang setelah check-in
alter table public.meja_peserta
  add constraint peserta_pulang_setelah_checkin check (
    pulang_at is null or (checkin_at is not null and pulang_at >= checkin_at)
  );

-- durasi_detik hanya diisi saat peserta pulang atau Meja selesai
alter table public.meja_peserta
  add constraint peserta_durasi_saat_pulang check (durasi_detik is null or pulang_at is not null);

-- Riwayat Meja di Profil dan cek "saya peserta" di RLS
create index peserta_profile_idx on public.meja_peserta (profile_id);

"use strict";
// Dev 3 · RLS tabel Meja untuk klien supabase-js: hanya boleh MEMBACA (ADR-0009)
// Butuh schema auth + role anon/authenticated (ada di Supabase) dan tabel grup, grup_anggota, blokir

const UP = `
-- true jika saya Host atau co-host Meja ini
create or replace function public.is_host_meja(p_meja_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.meja m where m.id = p_meja_id and (select auth.uid()) in (m.host_id, m.cohost_id));
$$;

-- true jika saya sudah gabung Meja ini
create or replace function public.is_peserta_meja(p_meja_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.meja_peserta p where p.meja_id = p_meja_id and p.profile_id = (select auth.uid()));
$$;

-- true jika saya tidak diblokir Host, dan Grup publik / saya anggota / Host / peserta
create or replace function public.bisa_lihat_meja(p_meja_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.meja m join public.grup g on g.id = m.grup_id
    where m.id = p_meja_id
      and not exists (select 1 from public.blokir b where b.pemblokir_id = m.host_id and b.diblokir_id = (select auth.uid()))
      and (
        g.visibilitas = 'publik'
        or (select auth.uid()) in (m.host_id, m.cohost_id)
        or exists (select 1 from public.grup_anggota a where a.grup_id = m.grup_id and a.profile_id = (select auth.uid()))
        or exists (select 1 from public.meja_peserta p where p.meja_id = m.id and p.profile_id = (select auth.uid()))
      )
  );
$$;

alter table public.meja enable row level security;
alter table public.meja_segmen enable row level security;
alter table public.meja_peserta enable row level security;

revoke all on public.meja, public.meja_segmen, public.meja_peserta from anon, authenticated;

-- Semua kolom meja KECUALI qr_secret
grant select (
  id, grup_id, host_id, cohost_id, tempat_id,
  mapel, topik, mulai_rencana, selesai_rencana, patokan_teks, patokan_foto_path, suasana,
  status, jam_mulai_at, istirahat_sejak, total_istirahat_detik, segmen_aktif_id, selesai_at,
  alasan_batal, catatan_host, created_at
) on public.meja to authenticated;
grant select on public.meja_segmen, public.meja_peserta to authenticated;

create policy meja_select on public.meja for select to authenticated using (public.bisa_lihat_meja(id));
create policy meja_segmen_select on public.meja_segmen for select to authenticated using (public.bisa_lihat_meja(meja_id));
-- Daftar peserta hanya untuk diri sendiri, sesama peserta, dan Host/co-host
create policy meja_peserta_select on public.meja_peserta for select to authenticated
  using (profile_id = (select auth.uid()) or public.is_peserta_meja(meja_id) or public.is_host_meja(meja_id));
`;

const DOWN = `
drop policy if exists meja_peserta_select on public.meja_peserta;
drop policy if exists meja_segmen_select on public.meja_segmen;
drop policy if exists meja_select on public.meja;
alter table public.meja_peserta disable row level security;
alter table public.meja_segmen disable row level security;
alter table public.meja disable row level security;
drop function if exists public.bisa_lihat_meja(uuid);
drop function if exists public.is_peserta_meja(uuid);
drop function if exists public.is_host_meja(uuid);
`;

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction((transaction) => queryInterface.sequelize.query(UP, { transaction }));
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction((transaction) => queryInterface.sequelize.query(DOWN, { transaction }));
  },
};

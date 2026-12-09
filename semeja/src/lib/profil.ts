import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import type { z } from "zod";
import type { ProfilPublik, ProfilSaya } from "@/contracts/akun";
import { Minat, Profile, ProfileMinat } from "@/models/profile";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { daftarGrupSaya } from "./grup";

export const sertakanMinat = {
  association: Profile.associations.minat,
  attributes: ["id", "nama"],
  through: { attributes: [] },
};

export function keProfilPublik(profil: Profile): z.infer<typeof ProfilPublik> {
  return {
    id: profil.id,
    nama: profil.nama,
    username: profil.username,
    bio: profil.bio,
    pendidikan: profil.pendidikan,
    minat: (profil.minat ?? []).map(({ id, nama }) => ({ id, nama })).sort((a, b) => a.nama.localeCompare(b.nama, "id")),
  };
}

export async function ambilProfilSaya(id: string): Promise<ProfilSaya> {
  const profil = await Profile.findByPk(id, { include: sertakanMinat });
  if (!profil) throw new HttpError("PROFILE_INCOMPLETE", "Lengkapi profil untuk melanjutkan.");
  const grup = await daftarGrupSaya(id);
  return { ...keProfilPublik(profil), tanggalLahir: profil.tanggal_lahir, grup: grup.map(({ id, nama }) => ({ id, nama })) };
}

export async function pilihMinat(ids: string[], transaction: Transaction) {
  const unik = [...new Set(ids)];
  const tersedia = await Minat.findAll({ where: { id: unik }, transaction });
  const menurutId = new Map(tersedia.map((item) => [item.id, item]));
  return unik.map((id) => {
    const item = menurutId.get(id);
    if (!item) throw new HttpError("VALIDATION_FAILED", "Salah satu minat tidak tersedia.", { minatIds: "Pilih minat dari daftar yang tersedia." });
    return item;
  });
}

export async function simpanNamaMinat(namaMinat: string[], transaction: Transaction) {
  if (namaMinat.length === 0) return [];
  // Urutan kunci konsisten untuk permintaan bersamaan yang memuat nama yang sama.
  const opsi = { bind: [namaMinat], type: QueryTypes.SELECT as const, transaction };
  await sequelize.query(
    `select pg_advisory_xact_lock(kunci) from (
       select distinct hashtextextended('minat:' || lower(nama), 0) as kunci
       from unnest($1::text[]) as masukan(nama) order by kunci
     ) as kunci_minat`,
    opsi,
  );
  const baris = await sequelize.query<{ id: string | null; nama: string }>(
    `select distinct on (lower(masukan.nama)) tersedia.id, coalesce(tersedia.nama, masukan.nama) as nama
     from unnest($1::text[]) with ordinality as masukan(nama, urutan)
     left join lateral (
       select id, nama from minat where lower(nama) = lower(masukan.nama) order by nama limit 1
     ) as tersedia on true
     order by lower(masukan.nama), masukan.urutan`,
    opsi,
  );
  const baru = await Minat.bulkCreate(baris.filter(({ id }) => id === null).map(({ nama }) => ({ nama })), { transaction });
  return [...baris.flatMap(({ id, nama }) => id === null ? [] : [{ id, nama }]), ...baru];
}

export async function gantiMinat(profileId: string, minat: { id: string }[], transaction: Transaction) {
  await ProfileMinat.destroy({ where: { profile_id: profileId }, transaction });
  await ProfileMinat.bulkCreate(minat.map((item) => ({ profile_id: profileId, minat_id: item.id })), { transaction });
}

export async function salingTerblokir(id: string, targetId: string) {
  if (id === targetId) return false;
  // Tabel blokir menyusul bersama migrasi moderasi milik Dev 5.
  const [tabel] = await sequelize.query<{ tersedia: boolean }>("select to_regclass('public.blokir') is not null as tersedia", { type: QueryTypes.SELECT });
  if (!tabel?.tersedia) return false;
  const [hasil] = await sequelize.query<{ diblokir: boolean }>(
    `select exists (
       select 1 from blokir
       where (pemblokir_id = $1 and diblokir_id = $2) or (pemblokir_id = $2 and diblokir_id = $1)
     ) as diblokir`,
    { bind: [id, targetId], type: QueryTypes.SELECT },
  );
  return Boolean(hasil?.diblokir);
}

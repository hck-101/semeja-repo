import { UniqueConstraintError } from "sequelize";
import { BuatProfilBody } from "@/contracts/akun";
import { handle, HttpError, ok, parseBody, requireAuthId } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilProfilSaya, gantiMinat, pilihMinat, simpanNamaMinat } from "@/lib/profil";
import { cukupUsia } from "@/lib/tanggal-lahir";
import { Profile } from "@/models/profile";
import { Topic } from "@/models/topic";

export const POST = handle(async (req: Request) => {
  const id = await requireAuthId(req);
  const input = await parseBody(req, BuatProfilBody);
  if (!cukupUsia(input.tanggalLahir)) {
    throw new HttpError("UNDER_AGE", "Semeja hanya untuk pengguna 18 tahun ke atas.");
  }

  let dibuat = false;
  try {
    dibuat = await sequelize.transaction(async (transaction) => {
      if (await Profile.findByPk(id, { attributes: ["id"], transaction })) return false;
      const minat = input.minatNama
        ? await simpanNamaMinat(input.minatNama, transaction)
        : await pilihMinat(input.minatIds, transaction);
      await Profile.create({
        id, nama: input.nama, username: input.username, tanggal_lahir: input.tanggalLahir,
        pendidikan: input.pendidikan?.trim() || null, bio: input.bio?.trim() || null,
      }, { transaction });
      await gantiMinat(id, minat, transaction);
      await Topic.bulkCreate(minat.map(({ nama }, urutan) => ({ profile_id: id, nama, urutan })), { transaction });
      return true;
    });
  } catch (error) {
    if (!(error instanceof UniqueConstraintError)) throw error;
    if (await Profile.findByPk(id, { attributes: ["id"] })) return ok(await ambilProfilSaya(id));
    if (!error.errors.some((item) => item.path === "username")) throw error;
    throw new HttpError("USERNAME_TAKEN", "Nama pengguna sudah dipakai.");
  }
  return ok(await ambilProfilSaya(id), dibuat ? 201 : 200);
});

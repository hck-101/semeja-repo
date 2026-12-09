import { UbahProfilBody } from "@/contracts/akun";
import { handle, HttpError, ok, parseBody, requireAuthId } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilProfilSaya, gantiMinat, pilihMinat, simpanNamaMinat } from "@/lib/profil";
import { Profile } from "@/models/profile";

export const GET = handle(async (req: Request) => {
  const id = await requireAuthId(req);
  return ok(await ambilProfilSaya(id));
});

export const PATCH = handle(async (req: Request) => {
  const id = await requireAuthId(req);
  const input = await parseBody(req, UbahProfilBody);

  await sequelize.transaction(async (transaction) => {
    const profil = await Profile.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!profil) throw new HttpError("PROFILE_INCOMPLETE", "Lengkapi profil untuk melanjutkan.");
    await profil.update({
      ...(input.nama !== undefined && { nama: input.nama }),
      ...(input.pendidikan !== undefined && { pendidikan: input.pendidikan.trim() || null }),
      ...(input.bio !== undefined && { bio: input.bio.trim() || null }),
    }, { transaction });
    if (input.minatNama) await gantiMinat(id, await simpanNamaMinat(input.minatNama, transaction), transaction);
    else if (input.minatIds) await gantiMinat(id, await pilihMinat(input.minatIds, transaction), transaction);
  });

  return ok(await ambilProfilSaya(id));
});

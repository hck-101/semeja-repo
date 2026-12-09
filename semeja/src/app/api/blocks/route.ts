import { QueryTypes } from "sequelize";
import { BlokirBody } from "@/contracts/moderasi";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";

/** GET /api/blocks — daftar akun yang saya blokir, terbaru dulu (untuk "Akun diblokir" di Profil). */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  const daftar = await sequelize.query<{ id: string; username: string; nama: string }>(
    `select p.id, p.username, p.nama from blokir b join profiles p on p.id = b.diblokir_id
     where b.pemblokir_id = :saya order by b.created_at desc`,
    { replacements: { saya: user.id }, type: QueryTypes.SELECT },
  );
  return ok(daftar);
});

/** POST /api/blocks — blokir pengguna lain. Memblokir dua kali tetap berhasil. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { userId } = await parseBody(req, BlokirBody);
  if (userId === user.id) throw new HttpError("VALIDATION_FAILED", "Tidak dapat memblokir diri sendiri.");

  const [target] = await sequelize.query("select id from profiles where id = :userId", {
    replacements: { userId },
    type: QueryTypes.SELECT,
  });
  if (!target) throw new HttpError("NOT_FOUND", "Pengguna tidak ditemukan.");

  await sequelize.query(
    "insert into blokir (pemblokir_id, diblokir_id) values (:saya, :userId) on conflict do nothing",
    { replacements: { saya: user.id, userId } },
  );
  return ok({ userId }, 201);
});

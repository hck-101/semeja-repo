import { connection } from "next/server";
import { BuatTopikBody } from "@/contracts/akun";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { Profile } from "@/models/profile";
import { keTopik, Topic } from "@/models/topic";

const daftar = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const topik = await Topic.findAll({
    where: { profile_id: id },
    attributes: ["id", "nama", "warna", "urutan"],
    order: [["urutan", "ASC"], ["nama", "ASC"], ["id", "ASC"]],
  });
  return ok(topik.map(keTopik));
});

export async function GET(req: Request) {
  await connection();
  return daftar(req, undefined);
}

export const POST = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const input = await parseBody(req, BuatTopikBody);

  const topik = await sequelize.transaction(async (transaction) => {
    await Profile.findByPk(id, { attributes: ["id"], lock: transaction.LOCK.UPDATE, transaction });
    const terakhir = await Topic.max("urutan", { where: { profile_id: id }, transaction });
    const urutan = typeof terakhir === "number" && Number.isFinite(terakhir) ? terakhir + 1 : 0;
    return Topic.create({ ...input, profile_id: id, urutan }, { transaction });
  });

  return ok(keTopik(topik), 201);
});

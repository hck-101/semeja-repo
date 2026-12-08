import { connection } from "next/server";
import { handle, ok, requireUser } from "@/lib/api";
import { Topic } from "@/models/topic";

const daftar = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const topik = await Topic.findAll({
    where: { profile_id: id },
    attributes: ["id", "nama", "warna", "urutan"],
    order: [["urutan", "ASC"], ["nama", "ASC"], ["id", "ASC"]],
  });
  return ok(topik.map(({ id, nama, warna, urutan }) => ({ id, nama, warna, urutan })));
});

export async function GET(req: Request) {
  await connection();
  return daftar(req, undefined);
}

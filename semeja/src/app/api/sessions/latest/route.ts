import { connection } from "next/server";
import { Op } from "sequelize";
import { handle, ok, requireUser } from "@/lib/api";
import { keSesi, StudySession } from "@/models/study-session";

const terakhir = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const sesi = await StudySession.findOne({
    where: { profile_id: id, sumber: "solo", selesai_at: { [Op.ne]: null } },
    order: [["selesai_at", "DESC"], ["mulai_at", "DESC"], ["id", "DESC"]],
  });
  const response = ok(sesi ? keSesi(sesi) : null);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});

export async function GET(req: Request) {
  await connection();
  return terakhir(req, undefined);
}

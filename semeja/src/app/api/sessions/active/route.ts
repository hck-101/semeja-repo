import { connection } from "next/server";
import { handle, ok, requireUser } from "@/lib/api";
import { keSesi, StudySession } from "@/models/study-session";

const aktif = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const sesi = await StudySession.findOne({ where: { profile_id: id, sumber: "solo", selesai_at: null } });
  return ok(sesi ? keSesi(sesi) : null);
});

export async function GET(req: Request) {
  await connection();
  return aktif(req, undefined);
}

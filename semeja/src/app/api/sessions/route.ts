import { UniqueConstraintError } from "sequelize";
import { MulaiSesiBody } from "@/contracts/akun";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { keSesi, StudySession } from "@/models/study-session";
import { Topic } from "@/models/topic";

export const POST = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  const input = await parseBody(req, MulaiSesiBody);

  try {
    const sesi = await sequelize.transaction(async (transaction) => {
      const topik = await Topic.findOne({
        where: { id: input.topicId, profile_id: id },
        attributes: ["id"],
        lock: transaction.LOCK.KEY_SHARE,
        transaction,
      });
      if (!topik) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");

      return StudySession.create({
        profile_id: id,
        sumber: "solo",
        topic_id: topik.id,
        mode: input.mode,
        durasi_rencana_menit: input.durasiRencanaMenit,
      }, { transaction });
    });
    return ok(keSesi(sesi), 201);
  } catch (error) {
    if (error instanceof UniqueConstraintError && "constraint" in error.parent
      && error.parent.constraint === "study_sessions_satu_solo_aktif") {
      throw new HttpError("SESSION_ALREADY_ACTIVE", "Masih ada sesi belajar mandiri yang aktif.");
    }
    throw error;
  }
});

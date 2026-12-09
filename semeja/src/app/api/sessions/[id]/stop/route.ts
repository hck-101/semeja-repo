import { Id } from "@/contracts/common";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { keSesi, StudySession } from "@/models/study-session";

export const POST = handle(async (req: Request, { params }: RouteContext<"/api/sessions/[id]/stop">) => {
  const user = await requireUser(req);
  const id = Id.safeParse((await params).id);
  if (!id.success) throw new HttpError("NOT_FOUND", "Sesi tidak ditemukan.");

  const sesi = await sequelize.transaction(async (transaction) => {
    const aktif = await StudySession.findOne({
      where: { id: id.data, profile_id: user.id, sumber: "solo" },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    if (!aktif) throw new HttpError("NOT_FOUND", "Sesi tidak ditemukan.");
    if (aktif.selesai_at) throw new HttpError("SESSION_NOT_ACTIVE", "Sesi belajar mandiri ini sudah selesai.");

    const mulai = aktif.mulai_at.getTime();
    const sekarang = Date.now();
    const batasFokus = aktif.durasi_rencana_menit === null ? sekarang : mulai + aktif.durasi_rencana_menit * 60_000;
    const selesai = Math.max(mulai, Math.min(sekarang, batasFokus));
    return aktif.update({
      selesai_at: new Date(selesai),
      durasi_detik: Math.floor((selesai - mulai) / 1000),
    }, { transaction });
  });

  return ok(keSesi(sesi));
});

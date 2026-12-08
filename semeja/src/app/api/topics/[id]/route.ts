import { UbahTopikBody } from "@/contracts/akun";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { keTopik, Topic } from "@/models/topic";

export const PATCH = handle(async (req: Request, { params }: RouteContext<"/api/topics/[id]">) => {
  const user = await requireUser(req);
  const id = Id.safeParse((await params).id);
  if (!id.success) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");
  const input = await parseBody(req, UbahTopikBody);
  const where = { id: id.data, profile_id: user.id };

  if (Object.keys(input).length === 0) {
    const topik = await Topic.findOne({ where });
    if (!topik) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");
    return ok(keTopik(topik));
  }

  const [, [topik]] = await Topic.update(input, { where, returning: true });
  if (!topik) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");
  return ok(keTopik(topik));
});

export const DELETE = handle(async (req: Request, { params }: RouteContext<"/api/topics/[id]">) => {
  const user = await requireUser(req);
  const id = Id.safeParse((await params).id);
  if (!id.success) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");
  const jumlah = await Topic.destroy({ where: { id: id.data, profile_id: user.id } });
  if (jumlah === 0) throw new HttpError("NOT_FOUND", "Topik tidak ditemukan.");
  return ok({ id: id.data });
});

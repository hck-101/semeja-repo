import { Id } from "@/contracts/common";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";

/** DELETE /api/blocks/:userId — buka blokir. Membuka yang tidak diblokir tetap berhasil. */
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/blocks/[userId]">) => {
  const user = await requireUser(req);
  const { userId } = await ctx.params;
  if (!Id.safeParse(userId).success) throw new HttpError("NOT_FOUND", "Pengguna tidak ditemukan.");

  await sequelize.query("delete from blokir where pemblokir_id = :saya and diblokir_id = :userId", {
    replacements: { saya: user.id, userId },
  });
  return ok({ userId });
});

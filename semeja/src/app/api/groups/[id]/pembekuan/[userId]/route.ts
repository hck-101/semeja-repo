// Route Handler `/api/groups/:id/pembekuan/:userId` (Dev 2): Owner membatalkan pembekuan lebih awal.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";
import { batalkanPembekuan } from "@/lib/moderasi-grup";

type Konteks = KonteksRoute<{ id: string; userId: string }>;

/**
 * DELETE /api/groups/:id/pembekuan/:userId
 * Izin: hanya Owner. Semua pembekuan aktif pengguna itu di Grup ini dibatalkan.
 * @returns `null`.
 * @throws 403 NOT_GROUP_OWNER, 404 NOT_FOUND (tidak ada pembekuan aktif).
 */
export const DELETE = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id, userId } = await ctx.params;
  await wajibOwner(id, user.id);
  await batalkanPembekuan(id, userId);
  return ok(null);
});

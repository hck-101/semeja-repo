// Route Handler `/api/groups/:id/pembekuan` (Dev 2): daftar pembekuan yang masih berlaku di Grup.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";
import { daftarPembekuanAktif } from "@/lib/moderasi-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/pembekuan
 * Izin: hanya Owner.
 * @returns `Pembekuan[]` yang belum dibatalkan dan belum lewat waktunya.
 * @throws 403 NOT_GROUP_OWNER, 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibOwner(id, user.id);
  return ok(await daftarPembekuanAktif(id));
});

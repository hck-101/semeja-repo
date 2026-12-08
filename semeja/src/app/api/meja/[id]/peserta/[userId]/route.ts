// Route Handler `/api/meja/:id/peserta/:userId` (Dev 3): Host mengeluarkan peserta dari Meja.
import { keluarkanPeserta } from "@/lib/akhir-meja";
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { ambilMejaDetail } from "@/lib/meja";

// DELETE → MejaDetail, disiarkan sebagai event `dikeluarkan`; 403 NOT_MEJA_HOST/FORBIDDEN, 404 NOT_FOUND, 409 MEJA_CLOSED
export const DELETE = handle(async (req: Request, ctx: KonteksRoute<{ id: string; userId: string }>) => {
  const user = await requireUser(req);
  const { id, userId } = await ctx.params;
  await keluarkanPeserta(id, userId, user.id);
  return ok(await ambilMejaDetail(id, user.id));
});

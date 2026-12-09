// Route Handler `/api/meja/:id/segmen/:segmenId/lewati` (Dev 3): lewati segmen yang belum dimulai.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { lewatiSegmen } from "@/lib/jam-meja";

// POST → { segmen }, disiarkan sebagai event `segmen`; 404 NOT_FOUND, 403 NOT_MEJA_HOST, 409 INVALID_CLOCK_TRANSITION/MEJA_CLOSED
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string; segmenId: string }>) => {
  const user = await requireUser(req);
  const { id, segmenId } = await ctx.params;
  return ok(await lewatiSegmen(id, segmenId, user.id));
});

// Route Handler `/api/meja/:id/segmen` (Dev 3): tambah satu segmen di akhir rundown.
import { TambahSegmenBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { tambahSegmen } from "@/lib/jam-meja";

// POST { aktivitas, durasiRencanaMenit, catatan?, topik? } → 201 { segmen }, disiarkan sebagai event `segmen`; 403 NOT_MEJA_HOST, 409 MEJA_CLOSED, 422 INVALID_TIME_RANGE
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const body = await parseBody(req, TambahSegmenBody);
  return ok(await tambahSegmen(id, user.id, body), 201);
});

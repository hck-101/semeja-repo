// Route Handler `/api/meja/:id/clock` (Dev 3): tombol jam Host (mulai, lanjut ke segmen berikutnya, jeda, lanjut, selesai).
import { JamBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { ubahJam } from "@/lib/jam-meja";

// POST { aksi } → { jam, segmen }, disiarkan sebagai event `jam`; 403 NOT_MEJA_HOST, 409 INVALID_CLOCK_TRANSITION
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const { aksi } = await parseBody(req, JamBody);
  return ok(await ubahJam(id, user.id, aksi));
});

// Route Handler `/api/meja/:id/cancel` (Dev 3): Host membatalkan Meja sebelum dimulai.
import { BatalMejaBody } from "@/contracts/meja";
import { batalkanMeja } from "@/lib/akhir-meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { ambilMejaDetail } from "@/lib/meja";

// POST { alasan? } → MejaDetail, disiarkan sebagai event `dibatalkan`; 403 NOT_MEJA_HOST, 409 MEJA_CLOSED/MEJA_NOT_EDITABLE
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const { alasan } = await parseBody(req, BatalMejaBody);
  await batalkanMeja(id, user.id, alasan);
  return ok(await ambilMejaDetail(id, user.id));
});

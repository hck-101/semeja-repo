// Route Handler `/api/meja/:id/leave` (Dev 3): Pulang duluan, waktu belajar peserta dicatat ke statistik.
import { pulangDuluan } from "@/lib/akhir-meja";
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";

// POST → { durasiDetik, sesiId }, disiarkan sebagai event `pulang`; 409 NOT_CHECKED_IN/MEJA_CLOSED/INVALID_CLOCK_TRANSITION
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await pulangDuluan(id, user.id));
});

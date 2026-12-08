// Route Handler `/api/meja/:id/qr` (Dev 3): token QR kedatangan untuk layar Host.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { buatQr } from "@/lib/kehadiran-meja";

// GET: Host/co-host → { token, berlakuSampai }, token berganti tiap 60 detik; 403 NOT_MEJA_HOST, 409 MEJA_CLOSED
export const GET = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await buatQr(id, user.id));
});

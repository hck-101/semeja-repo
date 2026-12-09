// Check-in peserta lewat QR, atau mandiri untuk Host/co-host saat Meja berjalan.
import { CheckinBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { checkinMeja } from "@/lib/kehadiran-meja";

// POST { token } → { saya, jam }; 422 INVALID_QR_TOKEN, 409 MEJA_NOT_TODAY/ALREADY_CHECKED_IN/MEJA_CLOSED, 403 FROZEN_IN_GROUP/NOT_GROUP_MEMBER
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const input = await parseBody(req, CheckinBody);
  return ok(await checkinMeja(id, user.id, "token" in input ? input.token : undefined));
});

// Route Handler `/api/groups/:id/meja` (Dev 3): buka Meja baru di Grup.
import { BuatMejaBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibBolehBukaMeja } from "@/lib/izin-grup";
import { ambilMejaDetail, buatMeja } from "@/lib/meja";

type Konteks = KonteksRoute<{ id: string }>;

// POST: Owner/anggota berizin, tidak dibekukan → 201 MejaDetail; 403 CANNOT_OPEN_MEJA/FROZEN_IN_GROUP, 422 PLACE_NOT_PUBLIC
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibBolehBukaMeja(id, user.id);
  const body = await parseBody(req, BuatMejaBody);
  const mejaId = await buatMeja(id, user.id, body);
  return ok(await ambilMejaDetail(mejaId, user.id), 201);
});

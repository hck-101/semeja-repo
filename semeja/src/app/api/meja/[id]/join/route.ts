// Route Handler `/api/meja/:id/join` (Dev 3): gabung dan batal gabung Meja.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { batalGabungMeja, gabungMeja } from "@/lib/kehadiran-meja";
import { ambilMejaDetail } from "@/lib/meja";

type Konteks = KonteksRoute<{ id: string }>;

// POST: Grup privat wajib anggota, Grup publik otomatis jadi anggota → MejaDetail; 403 NOT_GROUP_MEMBER/FROZEN_IN_GROUP, 409 MEJA_CLOSED
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await gabungMeja(id, user.id);
  return ok(await ambilMejaDetail(id, user.id));
});

// DELETE: hanya sebelum check-in → MejaDetail; 404 NOT_FOUND (belum gabung), 409 ALREADY_CHECKED_IN/MEJA_CLOSED
export const DELETE = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await batalGabungMeja(id, user.id);
  return ok(await ambilMejaDetail(id, user.id));
});

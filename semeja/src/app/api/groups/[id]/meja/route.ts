// Route Handler `/api/groups/:id/meja`: daftar Meja Grup (GET, Dev 2) dan buka Meja baru di Grup (POST, Dev 3).
import { BuatMejaBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota, wajibBolehBukaMeja } from "@/lib/izin-grup";
import { ambilMejaDetail, buatMeja } from "@/lib/meja";
import { daftarMejaGrup } from "@/lib/meja-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/meja — Meja akan datang dan riwayat Meja satu Grup, untuk tab Meja di detail Grup.
 * Izin: anggota Grup (non-anggota menemukan Meja lewat peta/daftar penemuan).
 * @returns `MejaGrup`.
 * @throws 403 NOT_GROUP_MEMBER, 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  return ok(await daftarMejaGrup(id, user.id));
});

// POST: Owner/anggota berizin, tidak dibekukan → 201 MejaDetail; 403 CANNOT_OPEN_MEJA/FROZEN_IN_GROUP, 422 PLACE_NOT_PUBLIC
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibBolehBukaMeja(id, user.id);
  const body = await parseBody(req, BuatMejaBody);
  const mejaId = await buatMeja(id, user.id, body);
  return ok(await ambilMejaDetail(mejaId, user.id), 201);
});

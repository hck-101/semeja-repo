// Route Handler `/api/meja/:id` (Dev 3): detail Meja dan ubah Meja.
import { UbahMejaBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { ambilMejaDetail, ubahMeja } from "@/lib/meja";

type Konteks = KonteksRoute<{ id: string }>;

// GET: lokasi, patokan, dan nama peserta disaring sesuai hak (ADR-0005) → MejaDetail; 404 NOT_FOUND/BLOCKED
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await ambilMejaDetail(id, user.id, { cekBlokir: true }));
});

// PATCH: Host/co-host, hanya saat terjadwal → MejaDetail; 403 NOT_MEJA_HOST, 409 MEJA_NOT_EDITABLE, 422 PLACE_NOT_PUBLIC
export const PATCH = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const body = await parseBody(req, UbahMejaBody);
  await ubahMeja(id, user.id, body);
  return ok(await ambilMejaDetail(id, user.id));
});

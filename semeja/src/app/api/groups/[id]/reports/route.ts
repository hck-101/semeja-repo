// Route Handler `/api/groups/:id/reports` (Dev 2): daftar laporan Grup untuk Owner (ADR-0012).
import { LaporanOwnerQuery } from "@/contracts";
import { handle, parseQuery, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";
import { daftarLaporanGrup } from "@/lib/moderasi-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/reports?status=baru|ditinjau|selesai&cursor=
 * Izin: hanya Owner (identitas pelapor hanya untuk Owner).
 * @returns `{ data: LaporanUntukOwner[], nextCursor }` di tingkat teratas (format `page()` kontrak), terbaru dulu.
 * @throws 400 VALIDATION_FAILED (status/cursor salah), 403 NOT_GROUP_OWNER, 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const query = parseQuery(req, LaporanOwnerQuery);
  await wajibOwner(id, user.id);
  return Response.json(await daftarLaporanGrup(id, query.status, query.cursor));
});

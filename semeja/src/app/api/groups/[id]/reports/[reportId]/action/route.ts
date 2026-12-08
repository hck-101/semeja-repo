// Route Handler `/api/groups/:id/reports/:reportId/action` (Dev 2): tindakan Owner atas satu laporan.
import { TindakLaporanBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";
import { tindakLaporan } from "@/lib/moderasi-grup";

type Konteks = KonteksRoute<{ id: string; reportId: string }>;

/**
 * POST /api/groups/:id/reports/:reportId/action — body `TindakLaporanBody` (`aksi`, `catatan?`).
 * Izin: hanya Owner. Laporan menjadi `selesai`.
 * @returns `Pembekuan` untuk aksi `bekukan` (api-contract bagian 13), `null` untuk aksi lain.
 * @throws 400 VALIDATION_FAILED (sudah ditangani / hapus konten untuk laporan anggota),
 *   403 NOT_GROUP_OWNER, 404 NOT_FOUND, 409 MEJA_NOT_EDITABLE (Meja sudah dimulai).
 */
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id, reportId } = await ctx.params;
  await wajibOwner(id, user.id);
  const body = await parseBody(req, TindakLaporanBody);
  return ok(await tindakLaporan(id, reportId, user.id, body));
});

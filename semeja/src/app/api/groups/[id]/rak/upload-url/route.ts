// Route Handler `POST /api/groups/:id/rak/upload-url` (Dev 2): minta signed upload URL untuk file Rak.
import { MintaUploadBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota } from "@/lib/izin-grup";
import { buatUploadUrlRak } from "@/lib/rak";

/**
 * POST /api/groups/:id/rak/upload-url — langkah 1 upload file Rak.
 * Izin: anggota Grup. Body: `MintaUploadBody` (skema menolak > 10 MB dan tipe di luar daftar).
 * Browser lalu mengunggah langsung ke Storage, dan mencatatnya lewat `POST .../rak/file`.
 * @returns `MintaUploadRespons` (`uploadUrl`, `storagePath`).
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER.
 */
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  const body = await parseBody(req, MintaUploadBody);
  return ok(await buatUploadUrlRak(id, user.id, body.namaFile));
});

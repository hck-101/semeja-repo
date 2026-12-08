// Route Handler `POST /api/groups/:id/rak/file` (Dev 2): catat file Rak setelah upload ke Storage selesai.
import { CatatFileBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota } from "@/lib/izin-grup";
import { catatFileRak } from "@/lib/rak";

/**
 * POST /api/groups/:id/rak/file — langkah 2 upload file Rak.
 * Izin: anggota Grup, dan `storagePath` harus berasal dari upload-url milik pengguna ini di Grup ini.
 * Ukuran & tipe dicek ulang dari metadata Storage.
 * @returns 201 `RakItem`.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / FORBIDDEN, 404 NOT_FOUND (file belum ada),
 *   422 FILE_TOO_LARGE / FILE_TYPE_NOT_ALLOWED.
 */
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  const body = await parseBody(req, CatatFileBody);
  return ok(await catatFileRak(id, user.id, body), 201);
});

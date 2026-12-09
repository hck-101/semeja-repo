// Route Handler `/api/groups/:id/meja/patokan-upload-url` (Dev 3): signed upload URL foto patokan Meja.
import { PatokanUploadBody } from "@/contracts/meja";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota } from "@/lib/izin-grup";
import { buatUrlUploadPatokan } from "@/lib/patokan-meja";

// POST { mime, ukuran } → { path, token }; anggota Grup saja, izin buka/ubah Meja dicek saat Meja disimpan; 422 FILE_TOO_LARGE/FILE_TYPE_NOT_ALLOWED
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  const body = await parseBody(req, PatokanUploadBody);
  return ok(await buatUrlUploadPatokan(id, user.id, body));
});

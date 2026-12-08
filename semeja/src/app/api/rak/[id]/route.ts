// Route Handler `DELETE /api/rak/:id` (Dev 2): hapus item Rak beserta filenya.
import { handle, ok, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota, wajibOwner } from "@/lib/izin-grup";
import { ambilRakDasar, hapusRakItem } from "@/lib/rak";

/**
 * DELETE /api/rak/:id — hapus item Rak.
 * Izin: pengunggah yang masih anggota Grup, atau Owner Grup.
 * @returns `{ data: null }`.
 * @throws 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER, 404 NOT_FOUND.
 */
export const DELETE = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const item = await ambilRakDasar(id);

  // Pengunggah boleh menghapus miliknya sendiri; materi orang lain hanya oleh Owner.
  if (item.uploaderId === user.id) await wajibAnggota(item.grupId, user.id);
  else await wajibOwner(item.grupId, user.id);

  await hapusRakItem(id, item.storagePath);
  return ok(null);
});

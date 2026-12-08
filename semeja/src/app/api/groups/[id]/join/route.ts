// Route Handler `POST /api/groups/:id/join` (Dev 2): gabung langsung ke Grup publik.
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { ambilGrupDasar, ambilGrupDetail, tambahAnggota, type KonteksRoute } from "@/lib/grup";

/**
 * POST /api/groups/:id/join — gabung Grup publik.
 * Izin: login. Grup publik: langsung jadi anggota. Grup privat: harus lewat `/requests`.
 * TODO(keputusan tim): bentuk respons tidak diatur kontrak; sementara mengembalikan `GrupDetail`.
 * @returns `GrupDetail` setelah bergabung.
 * @throws 404 NOT_FOUND, 403 GROUP_IS_PRIVATE, 409 ALREADY_MEMBER.
 */
export const POST = handle(async (req: Request, ctx: KonteksRoute<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;

  const grup = await ambilGrupDasar(id);
  if (grup.visibilitas === "privat") throw new HttpError("GROUP_IS_PRIVATE");

  await tambahAnggota(grup.id, user.id);
  return ok(await ambilGrupDetail(grup.id, user.id));
});

// Route Handler `POST /api/groups/join-by-code` (Dev 2): gabung lewat link undangan.
import { GabungKodeBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { ambilGrupDetail, ambilUndanganGrup, tambahAnggota } from "@/lib/grup";

/**
 * POST /api/groups/join-by-code — gabung Grup memakai kode undangan.
 * Izin: login. Body: `GabungKodeBody`. Grup privat pun langsung masuk (api.md),
 * karena kode undangan dibagikan sendiri oleh Owner.
 * TODO(keputusan tim): bentuk respons tidak diatur kontrak; sementara mengembalikan `GrupDetail`.
 * @returns `GrupDetail` setelah bergabung.
 * @throws 400 VALIDATION_FAILED, 404 INVALID_INVITE_CODE, 409 ALREADY_MEMBER.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { code } = await parseBody(req, GabungKodeBody);

  const { id: grupId } = await ambilUndanganGrup(code, user.id);
  await tambahAnggota(grupId, user.id);
  return ok(await ambilGrupDetail(grupId, user.id));
});

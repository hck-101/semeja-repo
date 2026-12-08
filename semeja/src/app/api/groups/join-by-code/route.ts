// Route Handler `POST /api/groups/join-by-code` (Dev 2): gabung lewat link undangan.
import { QueryTypes } from "sequelize";
import { GabungKodeBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilGrupDetail, tambahAnggota } from "@/lib/grup";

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

  const grup = await sequelize.query<{ id: string }>("select id from grup where invite_code = $1", {
    bind: [code],
    type: QueryTypes.SELECT,
  });
  const grupId = grup[0]?.id;
  if (!grupId) throw new HttpError("INVALID_INVITE_CODE");

  await tambahAnggota(grupId, user.id);
  return ok(await ambilGrupDetail(grupId, user.id));
});

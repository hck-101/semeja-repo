// Route Handler `/api/groups/:id/members` (Dev 2): daftar anggota dan Owner menambah anggota lewat username.
import { QueryTypes } from "sequelize";
import { TambahAnggotaBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilAnggota, ambilGrupDasar, daftarAnggota, tambahAnggota, type KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/members — anggota + peran + izin buka Meja.
 * Izin: login (api.md tidak menyebut batasan).
 * TODO(keputusan tim): api.md tidak mengatur apakah non-anggota Grup privat boleh melihat daftar anggota.
 * @returns `Anggota[]`.
 * @throws 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  await requireUser(req);
  const { id } = await ctx.params;
  const grup = await ambilGrupDasar(id);
  return ok(await daftarAnggota(grup.id));
});

/**
 * POST /api/groups/:id/members — Owner menambah anggota lewat username.
 * Izin: hanya Owner. Body: `TambahAnggotaBody`.
 * @returns 201 `Anggota`.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER, 404 NOT_FOUND (username), 409 ALREADY_MEMBER.
 */
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibOwner(id, user.id);
  const { username } = await parseBody(req, TambahAnggotaBody);

  const profil = await sequelize.query<{ id: string }>("select id from profiles where username = $1", {
    bind: [username],
    type: QueryTypes.SELECT,
  });
  const profileId = profil[0]?.id;
  if (!profileId) throw new HttpError("NOT_FOUND", "Nama pengguna tidak ditemukan");

  await tambahAnggota(id, profileId);
  return ok(await ambilAnggota(id, profileId), 201);
});

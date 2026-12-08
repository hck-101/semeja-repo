// Route Handler `/api/groups/:id` (Dev 2): detail Grup dan ubah Grup.
import { QueryTypes } from "sequelize";
import { UbahGrupBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilGrupDetail, type KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id — detail Grup + status keanggotaan saya.
 * Izin: login. Non-anggota tetap boleh melihat (dibutuhkan untuk alur minta gabung Grup privat);
 * `inviteCode` hanya terisi untuk Owner.
 * @returns `GrupDetail`.
 * @throws 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await ambilGrupDetail(id, user.id));
});

/**
 * PATCH /api/groups/:id — ubah nama, deskripsi, foto, atau visibilitas.
 * Izin: hanya Owner. Body: `UbahGrupBody` (semua field opsional; yang tidak dikirim tidak berubah).
 * @returns `GrupDetail` terbaru.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER.
 */
export const PATCH = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibOwner(id, user.id);
  const body = await parseBody(req, UbahGrupBody);

  // coalesce: field yang tidak dikirim (null di bind) mempertahankan nilai lama.
  await sequelize.query(
    `update grup
        set nama = coalesce($2, nama),
            deskripsi = coalesce($3, deskripsi),
            foto_path = coalesce($4, foto_path),
            visibilitas = coalesce($5::visibilitas_grup, visibilitas)
      where id = $1`,
    {
      bind: [id, body.nama ?? null, body.deskripsi ?? null, body.fotoPath ?? null, body.visibilitas ?? null],
      type: QueryTypes.UPDATE,
    },
  );

  return ok(await ambilGrupDetail(id, user.id));
});

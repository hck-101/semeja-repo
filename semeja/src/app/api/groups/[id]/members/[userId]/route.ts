// Route Handler `/api/groups/:id/members/:userId` (Dev 2): ubah izin buka Meja dan keluarkan/keluar dari Grup.
import { QueryTypes } from "sequelize";
import { UbahAnggotaBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilAnggota, pastikanId, type KonteksRoute } from "@/lib/grup";
import { wajibAnggota, wajibOwner } from "@/lib/izin-grup";

type Konteks = KonteksRoute<{ id: string; userId: string }>;

/**
 * PATCH /api/groups/:id/members/:userId — atur izin "boleh buka Meja".
 * Izin: hanya Owner. Body: `UbahAnggotaBody`.
 * TODO(keputusan tim): mengubah izin Owner sendiri tidak diatur dokumen (Owner selalu boleh buka Meja).
 * @returns `Anggota` terbaru.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER, 404 NOT_FOUND (bukan anggota).
 */
export const PATCH = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id, userId } = await ctx.params;
  await wajibOwner(id, user.id);
  pastikanId(userId, "Anggota tidak ditemukan");
  const { bolehBukaMeja } = await parseBody(req, UbahAnggotaBody);

  const baris = await sequelize.query<{ profile_id: string }>(
    `update grup_anggota set boleh_buka_meja = $3
      where grup_id = $1 and profile_id = $2
      returning profile_id`,
    { bind: [id, userId, bolehBukaMeja], type: QueryTypes.SELECT },
  );
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Anggota tidak ditemukan");

  return ok(await ambilAnggota(id, userId));
});

/**
 * DELETE /api/groups/:id/members/:userId — Owner mengeluarkan anggota, atau anggota keluar sendiri.
 * Izin: diri sendiri (wajib anggota), atau Owner untuk anggota lain.
 * Owner tidak bisa keluar dari Grupnya sendiri: belum ada fitur pindah kepemilikan, dan Grup tanpa
 * Owner tidak bisa dikelola lagi (permintaan gabung, laporan, pengaturan).
 * @returns `{ data: null }`.
 * @throws 400 VALIDATION_FAILED (Owner keluar sendiri), 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER, 404 NOT_FOUND (bukan anggota).
 */
export const DELETE = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id, userId } = await ctx.params;

  // Keluar sendiri cukup anggota; mengeluarkan orang lain hanya Owner.
  if (userId === user.id) {
    const saya = await wajibAnggota(id, user.id);
    if (saya.peran === "owner") {
      throw new HttpError("VALIDATION_FAILED", "Pemilik tidak dapat keluar dari Grupnya sendiri", {
        userId: "Pemilik tidak dapat keluar dari Grupnya sendiri",
      });
    }
  } else await wajibOwner(id, user.id);
  pastikanId(userId, "Anggota tidak ditemukan");

  const baris = await sequelize.query<{ profile_id: string }>(
    "delete from grup_anggota where grup_id = $1 and profile_id = $2 returning profile_id",
    { bind: [id, userId], type: QueryTypes.SELECT },
  );
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Anggota tidak ditemukan");

  return ok(null);
});

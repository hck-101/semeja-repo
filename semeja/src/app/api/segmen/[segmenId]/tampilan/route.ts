import { TampilanBody } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { requireHost } from "@/lib/izin-meja";
import { jumlahKontenPenampil, kunciMejaDanSegmen } from "@/lib/konten-penampil";
import { siarkanKeMeja } from "@/lib/realtime";

export const POST = handle(async (req: Request, ctx: RouteContext<"/api/segmen/[segmenId]/tampilan">) => {
  const { id } = await requireUser(req);
  const { segmenId } = await ctx.params;
  if (!Id.safeParse(segmenId).success) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  const { indeks } = await parseBody(req, TampilanBody);

  const mejaId = await sequelize.transaction(async (transaction) => {
    const { meja, segmen } = await kunciMejaDanSegmen(segmenId, transaction);
    requireHost(meja, id);
    const bolehPindah = meja.status === "berlangsung" || (meja.status === "jeda" && segmen.aktivitas === "presentasi");
    if (meja.segmen_aktif_id !== segmen.id || !bolehPindah || segmen.status !== "berjalan") {
      throw new HttpError("SEGMENT_NOT_RUNNING", "Segmen harus sedang berjalan untuk mengganti tampilan.");
    }
    if (indeks >= await jumlahKontenPenampil(segmen, transaction)) throw new HttpError("VALIDATION_FAILED", "Posisi konten di luar batas.");
    await segmen.update({ indeks_tampil: indeks }, { transaction });
    return meja.id;
  });

  await siarkanKeMeja(mejaId, { tipe: "tampilan", segmenId, indeks });
  return ok({ segmenId, indeks });
});

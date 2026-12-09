import { GenerateKontenBody, kontenTerkunci } from "@/contracts/challenge";
import { Id } from "@/contracts/common";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { buatDrafKonten } from "@/lib/draf-konten";
import { requireHost } from "@/lib/izin-meja";
import { Meja, MejaSegmen } from "@/models/meja";

/**
 * POST /api/segmen/:segmenId/konten/generate — Host/co-host minta draf konten dari AI.
 * Draf TIDAK disimpan; Host mengedit lalu menyimpannya lewat PUT /konten.
 */
// shortcut: belum ada batas jumlah panggilan AI per pengguna; tambahkan rate limit kalau kuota Gemini mulai habis.
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/segmen/[segmenId]/konten/generate">) => {
  const user = await requireUser(req);
  const { segmenId } = await ctx.params;
  const segmen = Id.safeParse(segmenId).success ? await MejaSegmen.findByPk(segmenId) : null;
  const meja = segmen ? await Meja.findByPk(segmen.meja_id) : null;
  if (!segmen || !meja) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  requireHost(meja, user.id);

  const body = await parseBody(req, GenerateKontenBody);
  if (body.aktivitas !== segmen.aktivitas) throw new HttpError("SEGMENT_TYPE_MISMATCH", "Jenis konten tidak sama dengan aktivitas segmen.");
  if (kontenTerkunci({ status: meja.status, mulaiRencana: meja.mulai_rencana })) {
    throw new HttpError("CONTENT_LOCKED", "Konten terkunci karena Meja sudah dimulai atau jam mulainya sudah lewat.");
  }

  return ok({ draf: await buatDrafKonten(body, { mapelMeja: meja.mapel, topikMeja: meja.topik, topikSegmen: segmen.topik }) });
});

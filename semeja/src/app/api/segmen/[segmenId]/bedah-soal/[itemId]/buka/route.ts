import { Id } from "@/contracts/common";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { bukaJawaban } from "@/lib/bedah-diskusi";

export const POST = handle(
  async (request: Request, ctx: RouteContext<"/api/segmen/[segmenId]/bedah-soal/[itemId]/buka">) => {
    const user = await requireUser(request);
    const { segmenId, itemId } = await ctx.params;

    // ID rusak dijawab 404 di sini; kalau diteruskan, Postgres menolak cast uuid dan route menjawab 500.
    if (!Id.safeParse(segmenId).success || !Id.safeParse(itemId).success) {
      throw new HttpError("NOT_FOUND", "Soal tidak ditemukan di segmen ini.");
    }

    return ok(await bukaJawaban(segmenId, itemId, user.id));
  },
);

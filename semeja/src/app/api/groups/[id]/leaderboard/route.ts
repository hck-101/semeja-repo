// Route Handler `/api/groups/:id/leaderboard` (Dev 2): peringkat anggota dari waktu belajar di Meja Grup ini.
import { LeaderboardQuery } from "@/contracts";
import { handle, ok, parseQuery, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota } from "@/lib/izin-grup";
import { ambilLeaderboard } from "@/lib/leaderboard";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/leaderboard?range=week|all
 * Izin: anggota Grup (yang dibekukan tetap boleh melihat).
 * `week` = minggu kalender Senin–Minggu WIB (beda dari "minggu ini" di penemuan Meja).
 * @returns `Leaderboard`; maksimal 20 baris teratas + baris pengguna login jika di luar itu.
 * @throws 400 VALIDATION_FAILED (range salah), 403 NOT_GROUP_MEMBER, 404 NOT_FOUND.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const { range } = parseQuery(req, LeaderboardQuery);
  await wajibAnggota(id, user.id);
  return ok(await ambilLeaderboard(id, user.id, range));
});

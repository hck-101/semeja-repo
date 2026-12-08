// Route Handler `/api/discover/recommendations` (Dev 4): bagian "Sesuai minatmu" di atas Daftar.
import { RekomendasiQuery } from "@/contracts";
import { handle, ok, parseQuery, requireUser } from "@/lib/api";
import { ambilRekomendasi } from "@/lib/penemuan-rekomendasi";

/**
 * GET /api/discover/recommendations — maksimal 5 Meja yang cocok dengan minat di profil saya (P2).
 * Izin: login. Query: `RekomendasiQuery` (area dan/atau lat+lng, rentang waktu).
 * Privasi lokasi dan saringan blokir sama dengan /api/discover/list (ADR-0005).
 * @returns `RekomendasiRespons`.
 * @throws 400 VALIDATION_FAILED, 401 UNAUTHENTICATED, 403 PROFILE_INCOMPLETE.
 */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  return ok(await ambilRekomendasi(parseQuery(req, RekomendasiQuery), user.id));
});

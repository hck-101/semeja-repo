// Route Handler `/api/discover/map` (Dev 4): Meja yang terlihat di dalam batas layar peta.
import { PetaQuery } from "@/contracts";
import { handle, ok, parseQuery, requireUser } from "@/lib/api";
import { ambilPeta } from "@/lib/penemuan-peta";

/**
 * GET /api/discover/map — titik tempat dan lingkaran kecamatan untuk peta penemuan.
 * Izin: login. Query: `PetaQuery` (batas layar, kecamatan, rentang waktu, minat).
 * Alamat persis hanya ikut untuk Grup publik, anggota Grup, atau Meja yang saya ikuti (ADR-0005).
 * @returns `PetaRespons`.
 * @throws 400 VALIDATION_FAILED, 401 UNAUTHENTICATED, 403 PROFILE_INCOMPLETE.
 */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  return ok(await ambilPeta(parseQuery(req, PetaQuery), user.id));
});

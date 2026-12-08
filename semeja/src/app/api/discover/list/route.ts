// Route Handler `/api/discover/list` (Dev 4): Meja dikelompokkan per Grup untuk tampilan Daftar.
import { DaftarQuery } from "@/contracts";
import { handle, parseQuery, requireUser } from "@/lib/api";
import { ambilDaftar } from "@/lib/penemuan-daftar";

/**
 * GET /api/discover/list — Meja per Grup, urut dari yang terdekat jika lat+lng dikirim.
 * Izin: login. Query: `DaftarQuery` (area dan/atau lat+lng, rentang waktu, minat, cursor).
 * Alamat persis hanya ikut untuk Grup publik, anggota Grup, atau Meja yang saya ikuti (ADR-0005).
 * @returns `DaftarRespons` di tingkat teratas ({ data, nextCursor }), tidak dibungkus ok().
 * @throws 400 VALIDATION_FAILED, 401 UNAUTHENTICATED, 403 PROFILE_INCOMPLETE.
 */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  return Response.json(await ambilDaftar(parseQuery(req, DaftarQuery), user.id));
});

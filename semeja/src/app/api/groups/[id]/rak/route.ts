// Route Handler `/api/groups/:id/rak` (Dev 2): lihat Rak Grup dan tambah materi berupa link.
import { TambahLinkBody } from "@/contracts";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import type { KonteksRoute } from "@/lib/grup";
import { wajibAnggota } from "@/lib/izin-grup";
import { daftarRak, tambahLinkRak } from "@/lib/rak";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * GET /api/groups/:id/rak — semua item Rak, terbaru lebih dulu.
 * Izin: anggota Grup (yang dibekukan tetap boleh melihat Rak, api-contract bagian 13).
 * @returns `RakItem[]`; item file membawa `fileUrl` signed berumur 1 jam.
 * @throws 403 NOT_GROUP_MEMBER.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  return ok(await daftarRak(id));
});

/**
 * POST /api/groups/:id/rak — tambah link (YouTube, Drive, dll.).
 * Izin: anggota Grup. Body: `TambahLinkBody`.
 * @returns 201 `RakItem`.
 * @throws 400 VALIDATION_FAILED (termasuk URL selain http/https), 403 NOT_GROUP_MEMBER.
 */
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibAnggota(id, user.id);
  const body = await parseBody(req, TambahLinkBody);
  return ok(await tambahLinkRak(id, user.id, body.judul, body.url), 201);
});

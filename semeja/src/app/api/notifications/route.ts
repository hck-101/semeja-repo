import { NotifikasiQuery } from "@/contracts/moderasi";
import { handle, HttpError, requireUser } from "@/lib/api";
import { daftarNotifikasi, NotifikasiError } from "@/lib/notifikasi";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const url = new URL(request.url);
  const query = NotifikasiQuery.safeParse({ cursor: url.searchParams.get("cursor") ?? undefined });
  if (!query.success) throw new HttpError("VALIDATION_FAILED", "Cursor notifikasi tidak valid.", { cursor: "tidak valid" });

  try {
    // Format daftar berhalaman di kontrak: { data, nextCursor } di tingkat teratas, bukan di dalam data.
    return Response.json(await daftarNotifikasi(user.id, query.data.cursor));
  } catch (error) {
    if (error instanceof NotifikasiError) throw new HttpError(error.code, error.message);
    throw error;
  }
});

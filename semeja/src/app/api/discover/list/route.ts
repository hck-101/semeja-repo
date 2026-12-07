import { DaftarQuery } from "@/contracts/discover";
import { handle, HttpError, requireUser } from "@/lib/api";
import { DiscoverDataError } from "@/lib/discover-data";
import { loadDiscoverList } from "@/lib/discover-list";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const url = new URL(request.url);
  const query = DaftarQuery.safeParse({
    area: url.searchParams.get("area") ?? undefined,
    lat: url.searchParams.get("lat") ?? undefined,
    lng: url.searchParams.get("lng") ?? undefined,
    waktu: url.searchParams.get("waktu") ?? undefined,
    minat: url.searchParams.get("minat") ?? undefined,
    cursor: url.searchParams.get("cursor") ?? undefined,
  });

  if (!query.success) {
    const fields = Object.fromEntries(
      query.error.issues.map((issue) => [issue.path.join(".") || "query", issue.message]),
    );
    throw new HttpError("VALIDATION_FAILED", "Parameter daftar Meja tidak valid.", fields);
  }

  try {
    // Format daftar berhalaman di kontrak: { data, nextCursor } di tingkat teratas, bukan di dalam data.
    return Response.json(await loadDiscoverList(query.data, user.id));
  } catch (error) {
    if (error instanceof DiscoverDataError) throw new HttpError("INTERNAL", error.message);
    throw error;
  }
});

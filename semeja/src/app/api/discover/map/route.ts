import { DiscoverMapQuery } from "@/contracts/discover";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { DiscoverMapError, loadDiscoverMap } from "@/lib/discover-map";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const url = new URL(request.url);
  const query = DiscoverMapQuery.safeParse({
    swLat: url.searchParams.get("swLat") ?? undefined,
    swLng: url.searchParams.get("swLng") ?? undefined,
    neLat: url.searchParams.get("neLat") ?? undefined,
    neLng: url.searchParams.get("neLng") ?? undefined,
    waktu: url.searchParams.get("waktu") ?? undefined,
    minat: url.searchParams.get("minat") ?? undefined,
  });

  if (!query.success) {
    const fields = Object.fromEntries(
      query.error.issues.map((issue) => [String(issue.path[0] ?? "query"), issue.message]),
    );
    throw new HttpError("VALIDATION_FAILED", "Batas dan filter peta tidak valid.", fields);
  }

  try {
    const data = await loadDiscoverMap(query.data, user.id);
    return ok(data);
  } catch (error) {
    if (error instanceof DiscoverMapError) throw new HttpError("INTERNAL", error.message);
    throw error;
  }
});

import { PetaQuery } from "@/contracts/discover";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { DiscoverDataError } from "@/lib/discover-data";
import { loadDiscoverMap } from "@/lib/discover-map";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  const url = new URL(request.url);
  const query = PetaQuery.safeParse({
    swLat: url.searchParams.get("swLat") ?? undefined,
    swLng: url.searchParams.get("swLng") ?? undefined,
    neLat: url.searchParams.get("neLat") ?? undefined,
    neLng: url.searchParams.get("neLng") ?? undefined,
    waktu: url.searchParams.get("waktu") ?? undefined,
    minat: url.searchParams.get("minat") ?? undefined,
  });

  if (!query.success) {
    const fields = Object.fromEntries(
      query.error.issues.map((issue) => [issue.path.join(".") || "query", issue.message]),
    );
    throw new HttpError("VALIDATION_FAILED", "Batas atau filter peta tidak valid.", fields);
  }

  try {
    return ok(await loadDiscoverMap(query.data, user.id));
  } catch (error) {
    if (error instanceof DiscoverDataError) throw new HttpError("INTERNAL", error.message);
    throw error;
  }
});

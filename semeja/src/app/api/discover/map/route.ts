import { DiscoverMapQuery } from "@/contracts/discover";
import { apiError } from "@/lib/api-response";
import { DiscoverMapError, loadDiscoverMap } from "@/lib/discover-map";
import { requireSupabaseUser } from "@/lib/supabase-auth";

export async function GET(request: Request): Promise<Response> {
  const authenticatedUser = await requireSupabaseUser(request);
  if (authenticatedUser instanceof Response) return authenticatedUser;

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
    return apiError("VALIDATION_FAILED", "Batas dan filter peta tidak valid.", fields);
  }

  try {
    const data = await loadDiscoverMap(query.data, authenticatedUser);
    return Response.json({ data });
  } catch (error) {
    if (error instanceof DiscoverMapError) return apiError("INTERNAL", error.message);
    return apiError("INTERNAL", "Peta gagal dimuat. Coba lagi.");
  }
}

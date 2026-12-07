import { AutocompleteQuery } from "@/contracts/tempat";
import { apiError } from "@/lib/api-response";
import { GeoapifyError, searchGeoapifyPlaces } from "@/lib/geoapify";
import { requireSupabaseUser } from "@/lib/supabase-auth";

// Menyediakan autocomplete tempat yang sudah divalidasi dan dibatasi ke Indonesia.
export async function GET(request: Request): Promise<Response> {
  const authenticatedUser = await requireSupabaseUser(request);
  if (authenticatedUser instanceof Response) return authenticatedUser;

  const url = new URL(request.url);
  const query = AutocompleteQuery.safeParse({
    q: url.searchParams.get("q")?.trim() ?? "",
    sessionToken: url.searchParams.get("sessionToken") ?? undefined,
    lat: url.searchParams.get("lat") ?? undefined,
    lng: url.searchParams.get("lng") ?? undefined,
  });

  if (!query.success) {
    const fields = Object.fromEntries(
      query.error.issues.map((issue) => [String(issue.path[0] ?? "query"), issue.message]),
    );

    return apiError("VALIDATION_FAILED", "Parameter pencarian tempat tidak valid.", fields);
  }

  try {
    const suggestions = await searchGeoapifyPlaces(query.data);
    return Response.json({ data: suggestions });
  } catch (error) {
    if (error instanceof GeoapifyError) {
      return apiError(error.code, error.message);
    }

    return apiError("INTERNAL", "Pencarian tempat gagal. Coba lagi.");
  }
}

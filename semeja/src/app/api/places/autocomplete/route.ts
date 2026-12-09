import { AutocompleteQuery } from "@/contracts/tempat";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { GeoapifyError, searchGeoapifyPlaces } from "@/lib/geoapify";

// Menyediakan autocomplete tempat yang sudah divalidasi dan dibatasi ke Indonesia.
export const GET = handle(async (request: Request) => {
  await requireUser(request);
  const url = new URL(request.url);
  const query = AutocompleteQuery.safeParse({
    q: url.searchParams.get("q")?.trim() ?? "",
    umum: url.searchParams.get("umum") ?? undefined,
    sessionToken: url.searchParams.get("sessionToken") ?? undefined,
    lat: url.searchParams.get("lat") ?? undefined,
    lng: url.searchParams.get("lng") ?? undefined,
  });

  if (!query.success) {
    const fields = Object.fromEntries(
      query.error.issues.map((issue) => [String(issue.path[0] ?? "query"), issue.message]),
    );

    throw new HttpError("VALIDATION_FAILED", "Parameter pencarian tempat tidak valid.", fields);
  }

  try {
    const hasil = await searchGeoapifyPlaces(query.data);
    return ok(hasil);
  } catch (error) {
    if (error instanceof GeoapifyError) throw new HttpError(error.code, error.message);
    throw error;
  }
});

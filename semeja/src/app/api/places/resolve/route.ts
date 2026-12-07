import { ResolvePlaceBody } from "@/contracts/tempat";
import { apiError } from "@/lib/api-response";
import { GeoapifyError, resolveGeoapifyPlace } from "@/lib/geoapify";
import { requireSupabaseUser } from "@/lib/supabase-auth";

// Autentikasi dilakukan sebelum mengakses cache atau API penyedia tempat.
export async function POST(request: Request): Promise<Response> {
  const authenticatedUser = await requireSupabaseUser(request);
  if (authenticatedUser instanceof Response) return authenticatedUser;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_FAILED", "Body permintaan harus berupa JSON.");
  }

  const parsed = ResolvePlaceBody.safeParse(body);
  if (!parsed.success) {
    const fields = Object.fromEntries(
      parsed.error.issues.map((issue) => [String(issue.path[0] ?? "body"), issue.message]),
    );
    return apiError("VALIDATION_FAILED", "Data tempat tidak valid.", fields);
  }

  try {
    const place = await resolveGeoapifyPlace(parsed.data.placeId);
    return Response.json({ data: place });
  } catch (error) {
    if (error instanceof GeoapifyError) return apiError(error.code, error.message);
    return apiError("INTERNAL", "Tempat gagal dimuat. Coba lagi.");
  }
}

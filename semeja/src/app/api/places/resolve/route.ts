import { ResolvePlaceBody } from "@/contracts/tempat";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { GeoapifyError, resolveGeoapifyPlace } from "@/lib/geoapify";

// Autentikasi dilakukan sebelum mengakses cache atau API penyedia tempat.
export const POST = handle(async (request: Request) => {
  await requireUser(request);
  const parsed = await parseBody(request, ResolvePlaceBody);

  try {
    const place = await resolveGeoapifyPlace(parsed.placeId);
    return ok(place);
  } catch (error) {
    if (error instanceof GeoapifyError) throw new HttpError(error.code, error.message);
    throw error;
  }
});

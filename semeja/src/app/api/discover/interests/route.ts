import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { DiscoverDataError, loadDiscoverInterests } from "@/lib/discover-data";

export const GET = handle(async (request: Request) => {
  await requireUser(request);
  try {
    return ok(await loadDiscoverInterests());
  } catch (error) {
    if (error instanceof DiscoverDataError) throw new HttpError("INTERNAL", error.message);
    throw error;
  }
});

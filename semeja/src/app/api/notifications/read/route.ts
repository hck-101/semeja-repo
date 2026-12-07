import { TandaiDibacaBody } from "@/contracts/moderasi";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { NotifikasiError, tandaiDibaca } from "@/lib/notifikasi";

export const PATCH = handle(async (request: Request) => {
  const user = await requireUser(request);
  const body = await parseBody(request, TandaiDibacaBody);

  try {
    return ok({ diperbarui: await tandaiDibaca(user.id, body.ids) });
  } catch (error) {
    if (error instanceof NotifikasiError) throw new HttpError(error.code, error.message);
    throw error;
  }
});

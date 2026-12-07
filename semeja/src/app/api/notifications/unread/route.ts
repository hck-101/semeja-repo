import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { jumlahBelumDibaca, NotifikasiError } from "@/lib/notifikasi";

export const GET = handle(async (request: Request) => {
  const user = await requireUser(request);
  try {
    return ok({ jumlah: await jumlahBelumDibaca(user.id) });
  } catch (error) {
    if (error instanceof NotifikasiError) throw new HttpError(error.code, error.message);
    throw error;
  }
});

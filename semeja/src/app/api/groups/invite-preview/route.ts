import { GabungKodeBody } from "@/contracts/grup";
import { handle, ok, parseBody, requireUser } from "@/lib/api";
import { ambilUndanganGrup } from "@/lib/grup";

export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const { code } = await parseBody(req, GabungKodeBody);
  return ok(await ambilUndanganGrup(code, user.id));
});

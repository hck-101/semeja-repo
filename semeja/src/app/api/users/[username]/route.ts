import { Username } from "@/contracts/akun";
import { handle, HttpError, ok, requireUser } from "@/lib/api";
import { keProfilPublik, salingTerblokir, sertakanMinat } from "@/lib/profil";
import { Profile } from "@/models/profile";

export const GET = handle(async (req: Request, { params }: RouteContext<"/api/users/[username]">) => {
  const user = await requireUser(req);
  const username = Username.safeParse((await params).username);
  if (!username.success) throw new HttpError("NOT_FOUND", "Profil tidak tersedia.");

  const profil = await Profile.findOne({ where: { username: username.data }, include: sertakanMinat });
  if (!profil) throw new HttpError("NOT_FOUND", "Profil tidak tersedia.");
  if (await salingTerblokir(user.id, profil.id)) throw new HttpError("BLOCKED", "Profil tidak tersedia.");
  return ok(keProfilPublik(profil));
});

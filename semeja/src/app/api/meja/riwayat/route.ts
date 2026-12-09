import { connection } from "next/server";
import { handle, ok, requireUser } from "@/lib/api";
import { daftarRiwayatMeja } from "@/lib/review-meja";

const riwayat = handle(async (req: Request) => {
  const user = await requireUser(req);
  const response = ok(await daftarRiwayatMeja(user.id));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
});

export async function GET(req: Request) {
  await connection();
  return riwayat(req, undefined);
}

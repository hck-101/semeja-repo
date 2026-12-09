import { connection } from "next/server";
import { handle, ok, requireUser } from "@/lib/api";
import { ambilLiga, gabungLiga } from "@/lib/liga";

function responsLiga(data: Awaited<ReturnType<typeof ambilLiga>>) {
  const response = ok(data);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

const bacaLiga = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  return responsLiga(await ambilLiga(id));
});

export async function GET(req: Request) {
  await connection();
  return bacaLiga(req, undefined);
}

export const POST = handle(async (req: Request) => {
  const { id } = await requireUser(req);
  return responsLiga(await gabungLiga(id));
});

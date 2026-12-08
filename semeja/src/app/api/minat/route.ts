import { connection } from "next/server";
import { handle, ok } from "@/lib/api";
import { Minat } from "@/models/profile";

const daftar = handle(async () => {
  const minat = await Minat.findAll({ attributes: ["id", "nama"], order: [["nama", "ASC"]] });
  return ok(minat.map(({ id, nama }) => ({ id, nama })));
});

export async function GET(req: Request) {
  await connection();
  return daftar(req, undefined);
}

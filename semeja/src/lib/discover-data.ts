import "server-only";
import { QueryTypes } from "sequelize";
import { z } from "zod";
import { Minat } from "@/contracts/akun";
import { sequelize } from "@/lib/db";

export class DiscoverDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiscoverDataError";
  }
}

export async function selectDiscoverRows<T extends z.ZodType>(
  sql: string,
  schema: T,
  replacements: Record<string, string | number | boolean | null>,
): Promise<z.output<T>[]> {
  let rows: unknown;
  try {
    rows = await sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
  } catch {
    throw new DiscoverDataError("Data discovery gagal dimuat dari database.");
  }

  const parsed = z.array(schema).safeParse(rows);
  if (!parsed.success) throw new DiscoverDataError("Data discovery di database tidak sesuai kontrak.");
  return parsed.data;
}

export async function loadDiscoverInterests(): Promise<z.infer<typeof Minat>[]> {
  return selectDiscoverRows(
    "SELECT id, nama FROM minat ORDER BY lower(nama), id",
    Minat,
    {},
  );
}

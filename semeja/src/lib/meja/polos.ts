// Hasil query Sequelize -> objek biasa; Date diubah ke string ISO supaya cocok dengan tipe di rows.ts
import type { Model } from "sequelize";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function polos<T>(hasil: Model<any, any> | null): T {
  return ubahTanggal(hasil?.get({ plain: true }) ?? null) as T;
}

function ubahTanggal(nilai: unknown): unknown {
  if (nilai instanceof Date) return nilai.toISOString();
  if (Array.isArray(nilai)) return nilai.map(ubahTanggal);
  if (nilai && typeof nilai === "object") return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, ubahTanggal(v)]));
  return nilai;
}

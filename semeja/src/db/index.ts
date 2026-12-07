// Koneksi Sequelize ke Postgres (DATABASE_URL) + semua model dan relasinya; hanya untuk server
import "server-only";
import pg from "pg";
import { Sequelize, type Model } from "sequelize";
import { initMeja, Meja, MejaPeserta, MejaSegmen } from "./models/meja";
import * as T from "./models/terkait";

function buatKoneksi() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi di .env.local");

  const sequelize = new Sequelize(url, {
    dialect: "postgres",
    dialectModule: pg, // wajib di Next.js supaya pg ikut terbaca
    logging: false,
    pool: { max: 5 },
    dialectOptions: process.env.DATABASE_SSL === "false" ? {} : { ssl: { require: true, rejectUnauthorized: false } },
    define: { freezeTableName: true, timestamps: false },
  });

  initMeja(sequelize);
  T.initTerkait(sequelize);

  // Relasi untuk include di detail Meja
  Meja.belongsTo(T.Grup, { as: "grup", foreignKey: "grup_id" });
  Meja.belongsTo(T.Tempat, { as: "tempat", foreignKey: "tempat_id" });
  Meja.belongsTo(T.Profile, { as: "host", foreignKey: "host_id" });
  Meja.belongsTo(T.Profile, { as: "cohost", foreignKey: "cohost_id" });
  Meja.hasMany(MejaSegmen, { as: "segmen", foreignKey: "meja_id" });
  Meja.hasMany(MejaPeserta, { as: "peserta", foreignKey: "meja_id" });
  MejaPeserta.belongsTo(T.Profile, { as: "profil", foreignKey: "profile_id" });
  T.MejaMateri.belongsTo(T.RakItem, { as: "rak", foreignKey: "rak_item_id" });

  return { sequelize, Meja, MejaSegmen, MejaPeserta, ...T };
}

let koneksi: ReturnType<typeof buatKoneksi> | null = null;

// Dibuat saat pertama dipakai (bukan saat import), jadi `next build` tidak butuh DATABASE_URL
export function db() {
  koneksi ??= buatKoneksi();
  return koneksi;
}

// Hasil query -> objek biasa; Date diubah ke string ISO supaya cocok dengan tipe di rows.ts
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

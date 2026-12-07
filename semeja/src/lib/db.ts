import "server-only";
import pg from "pg";
import { Sequelize } from "sequelize";

/** Koneksi Sequelize ke Postgres Supabase. Hanya di server. */
const buat = () =>
  new Sequelize(process.env.DATABASE_URL!, {
    dialect: "postgres",
    dialectModule: pg, // supaya bundler Next tidak perlu require("pg") dinamis
    dialectOptions: { ssl: { require: true, rejectUnauthorized: false } },
    pool: { max: 3 }, // serverless: koneksi sedikit per instance
    logging: false,
  });

// Simpan di globalThis supaya hot reload saat dev tidak membuka koneksi baru terus.
const g = globalThis as unknown as { sequelize?: Sequelize };
export const sequelize = (g.sequelize ??= buat());

// Koneksi sequelize-cli: DATABASE_URL dari .env.local (Postgres lokal atau Postgres milik Supabase)
try {
  process.loadEnvFile(".env.local");
} catch {}

const umum = {
  use_env_variable: "DATABASE_URL",
  dialect: "postgres",
  dialectOptions: process.env.DATABASE_SSL === "false" ? {} : { ssl: { require: true, rejectUnauthorized: false } },
};

module.exports = { development: umum, test: umum, production: umum };

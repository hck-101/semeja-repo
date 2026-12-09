// Konfigurasi sequelize-cli (migrasi). Pakai Session pooler (port 5432) sesuai ADR-0014.
try { process.loadEnvFile(".env"); } catch {} // di Vercel/CI env sudah ada, .env tidak perlu

const config = {
  url: process.env.DATABASE_URL_MIGRATE || process.env.DATABASE_URL,
  dialect: "postgres",
  dialectOptions: { ssl: { require: true, rejectUnauthorized: false } },
};

module.exports = { development: config, production: config };

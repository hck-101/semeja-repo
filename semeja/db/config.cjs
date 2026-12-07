// Konfigurasi sequelize-cli (migrasi). Koneksi dari DATABASE_URL di .env.
try { process.loadEnvFile(".env"); } catch {} // di Vercel/CI env sudah ada, .env tidak perlu

const config = {
  url: process.env.DATABASE_URL,
  dialect: "postgres",
  dialectOptions: { ssl: { require: true, rejectUnauthorized: false } },
};

module.exports = { development: config, production: config };

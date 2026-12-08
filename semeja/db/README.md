# Aturan migrasi database

Database: Postgres di Supabase, diakses lewat Sequelize (ADR-0014).

## Perintah (jalankan di folder `semeja/`)

- Buat migrasi: `npm run db:new -- <fitur>` → file baru di `db/migrations/`
- Jalankan: `npm run db:migrate`
- Batalkan yang terakhir: `npm run db:migrate:undo`

Butuh `DATABASE_URL_MIGRATE` (Session pooler, port 5432) di `.env`.

## Aturan

1. **Satu file per fitur**, contoh `...-akun.js`, `...-grup.js`. Jangan ubah file migrasi yang sudah di-merge; buat file baru.
2. **Nyalakan RLS tanpa policy di setiap tabel baru.** Sequelize tidak terkena RLS, tapi ini menutup akses lewat anon key.
3. **Pakai enum yang sudah ada** di `20261206000000-fondasi.cjs`. Tulis `type: "peran_grup"`, bukan `DataTypes.ENUM(...)` (itu membuat enum baru yang berbeda).
4. Nama tabel dan kolom pakai **snake_case** sesuai `docs/erd.md`.
5. Isi `down` supaya migrasi bisa dibatalkan.

## Contoh

```js
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("blokir", {
      pemblokir_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
      diblokir_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
    });
    await queryInterface.sequelize.query("alter table blokir enable row level security");
  },
  async down(queryInterface) {
    await queryInterface.dropTable("blokir");
  },
};
```

Kolom enum: `status: { type: "peran_grup", allowNull: false }`.
Id: `id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") }`.

## Di kode

`import { sequelize } from "@/lib/db"`. Model taruh di `src/models/`. Setiap route wajib cek izin sendiri.

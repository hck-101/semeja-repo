# Aturan migrasi database

Database: Postgres di Supabase, diakses lewat Sequelize (ADR-0014).

## Perintah (jalankan di folder `semeja/`)

- Buat migrasi: `npm run db:new -- <fitur>` → file baru di `db/migrations/`
- Jalankan: `npm run db:migrate`
- Batalkan yang terakhir: `npm run db:migrate:undo`

Butuh `DATABASE_URL_MIGRATE` (Session pooler, port 5432) di `.env`.

**Data dummy demo** (`db/seeders/`): `npm run db:seed` membuat 12 akun, 12 tempat, 12 Grup, dan 15 Meja di Jakarta Selatan. `npm run db:seed:undo` menghapusnya lagi. Butuh `SEED_PASSWORD` di `.env`; login akun dummy dengan `<username>@seed.semeja.test`, misalnya `rina.putri@seed.semeja.test`. Jadwal Meja dihitung dari waktu seeder dijalankan, jadi jalankan `db:seed:undo` lalu `db:seed` lagi menjelang demo.

## Aturan

1. **Satu file per fitur**, contoh `...-create-akun.cjs`, `...-create-grup.cjs`. Jangan ubah file migrasi yang sudah di-merge; buat file baru.
2. **Tabel dan index ditulis dengan `queryInterface`**: `createTable`, `addIndex`, `dropTable` (lihat Contoh). SQL mentah (`queryInterface.sequelize.query`) hanya untuk yang tidak didukung `queryInterface`: extension, enum, RLS, fungsi SQL, `pg_cron`, view.
3. **Bungkus `up` dalam satu transaksi** dan teruskan `{ transaction }` ke setiap langkah, supaya migrasi yang gagal di tengah tidak meninggalkan tabel setengah jadi.
4. **Nyalakan RLS tanpa policy di setiap tabel baru.** Sequelize tidak terkena RLS, tapi ini menutup akses lewat anon key.
5. **Pakai enum yang sudah ada** di `20261206000000-fondasi.cjs`. Tulis `type: "peran_grup"`, bukan `DataTypes.ENUM(...)` (itu membuat enum baru yang berbeda).
6. Nama tabel dan kolom pakai **snake_case** sesuai `docs/erd.md`.
7. Isi `down` supaya migrasi bisa dibatalkan.

## Contoh

```js
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.createTable(
        "blokir",
        {
          pemblokir_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
          diblokir_id: { type: Sequelize.UUID, primaryKey: true, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );
      await queryInterface.addIndex("blokir", ["diblokir_id"], { name: "blokir_diblokir_idx", transaction });
      await queryInterface.sequelize.query("alter table blokir enable row level security", { transaction });
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable("blokir");
  },
};
```

Pola kolom yang sering dipakai:

| Kebutuhan | Tulis |
| --- | --- |
| Id | `id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") }` |
| Enum dari fondasi | `status: { type: "peran_grup", allowNull: false }` |
| Waktu dibuat | `created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") }` (jadi `timestamptz`) |
| Titik PostGIS | `lokasi: { type: "extensions.geography(Point, 4326)", allowNull: false }` (PostGIS ada di schema `extensions`, jadi jangan pakai `Sequelize.GEOGRAPHY`) |
| Index gist | `addIndex("tempat", ["lokasi"], { name, using: "gist", transaction })` |
| Index ekspresi | `addIndex("tempat", [Sequelize.fn("lower", Sequelize.col("kecamatan"))], { name, transaction })` |
| Unique parsial | `addIndex(tabel, [kolom...], { name, unique: true, where: { status: "pending" }, transaction })` |

Selalu beri `name` pada index supaya bisa dirujuk (misal di `on conflict`) dan dibatalkan dengan jelas.

`20261206000000-fondasi.cjs` tetap SQL mentah karena isinya extension dan enum, bukan tabel.

## Di kode

`import { sequelize } from "@/lib/db"`. Model taruh di `src/models/`. Setiap route wajib cek izin sendiri.

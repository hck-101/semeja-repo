// Dev 2 · Bucket Storage privat `rak` untuk file Rak Grup (ADR-0014, US-16). Polanya sama dengan bucket
// `patokan-meja` milik Dev 3. Dilewati jika schema storage tidak ada (database lokal/uji, bukan Supabase).
// Tabel rak_item dibuat di migrasi 20261208190000-create-rak; tabel itu hanya menyimpan path file di bucket ini.

const BUCKET = "rak";
// Batas ukuran dan tipe dipaksa Storage saat upload, sama dengan RAK_MAKS_BYTE dan RAK_MIME_DIIZINKAN
// di src/contracts/grup.ts. Jika kontrak berubah, ubah juga di sini (lewat migrasi baru).
const MAKS_BYTE = 10 * 1024 * 1024;
const MIME_DIIZINKAN = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    // Privat: file hanya bisa dibuka lewat signed URL dari API (hanya anggota Grup).
    // on conflict: jika bucket sudah dibuat manual di dashboard, pengaturannya diseragamkan.
    const mime = MIME_DIIZINKAN.map((m) => `'${m}'`).join(", ");
    await queryInterface.sequelize.query(`
      do $$ begin
        if to_regclass('storage.buckets') is not null then
          insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
          values ('${BUCKET}', '${BUCKET}', false, ${MAKS_BYTE}, array[${mime}])
          on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
        end if;
      end $$`);
  },

  async down(queryInterface) {
    // Bucket yang masih berisi file tidak bisa dihapus lewat SQL; kosongkan dulu dari dashboard Storage.
    await queryInterface.sequelize.query(`
      do $$ begin
        if to_regclass('storage.buckets') is not null then
          delete from storage.buckets where id = '${BUCKET}';
        end if;
      exception when others then
        raise warning 'Bucket ${BUCKET} tidak dihapus: %', sqlerrm;
      end $$`);
  },
};

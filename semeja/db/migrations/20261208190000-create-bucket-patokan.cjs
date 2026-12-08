// Dev 3 · Bucket Storage privat `patokan-meja` untuk foto patokan (ADR-0014). Dilewati jika schema storage tidak ada (database lokal/uji).

const BUCKET = "patokan-meja";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    // Batas ukuran dan tipe dipaksa Storage, sama dengan PATOKAN_MAKS_BYTE dan PATOKAN_TIPE di src/contracts/meja.ts
    await queryInterface.sequelize.query(`
      do $$ begin
        if to_regclass('storage.buckets') is not null then
          insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
          values ('${BUCKET}', '${BUCKET}', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
          on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
        end if;
      end $$`);
  },

  async down(queryInterface) {
    // Bucket yang masih berisi foto tidak bisa dihapus lewat SQL; kosongkan dulu dari dashboard Storage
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

// Dev 2 · Tabel Rak: rak_item (ERD, ADR-0014). Materi Grup berupa link atau file di Supabase Storage.
// Urutan: WAJIB setelah migrasi grup (20261208090000) karena grup_id merujuk ke tabel grup.
// Enum jenis_rak memakai yang sudah dibuat di migrasi fondasi (db/README.md aturan 5).
// File-nya sendiri disimpan di bucket privat Storage `rak`; tabel ini hanya menyimpan path-nya.

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      // Item ikut terhapus jika Grup atau profil pengunggahnya dihapus.
      await queryInterface.createTable(
        "rak_item",
        {
          id: { type: Sequelize.UUID, primaryKey: true, defaultValue: Sequelize.literal("gen_random_uuid()") },
          grup_id: { type: Sequelize.UUID, allowNull: false, references: { model: "grup", key: "id" }, onDelete: "CASCADE" },
          uploader_id: { type: Sequelize.UUID, allowNull: false, references: { model: "profiles", key: "id" }, onDelete: "CASCADE" },
          jenis: { type: "jenis_rak", allowNull: false },
          judul: { type: Sequelize.TEXT, allowNull: false },
          url: { type: Sequelize.TEXT },
          storage_path: { type: Sequelize.TEXT },
          mime: { type: Sequelize.TEXT },
          ukuran_byte: { type: Sequelize.INTEGER },
          created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn("now") },
        },
        { transaction },
      );

      // Daftar Rak per Grup selalu diurutkan dari yang terbaru.
      await queryInterface.addIndex("rak_item", ["grup_id", "created_at"], { name: "rak_item_grup_created_idx", transaction });
      // Satu file Storage hanya boleh dicatat sekali, supaya tidak ada dua item yang menghapus file yang sama.
      await queryInterface.addIndex("rak_item", ["storage_path"], {
        name: "rak_item_storage_path_uniq",
        unique: true,
        where: { storage_path: { [Sequelize.Op.ne]: null } },
        transaction,
      });

      // Jaga bentuk data per jenis di database juga: link wajib url, file wajib path + ukuran maks. 10 MB.
      await queryInterface.sequelize.query(
        `alter table rak_item add constraint rak_item_isi_cek check (
           (jenis = 'link' and url is not null and storage_path is null)
           or (jenis = 'file' and storage_path is not null and url is null
               and ukuran_byte between 1 and 10485760)
         )`,
        { transaction },
      );

      // RLS tanpa policy: tabel tertutup dari REST API Supabase; izin dicek di API route (ADR-0014).
      await queryInterface.sequelize.query("alter table rak_item enable row level security", { transaction });
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("rak_item");
  },
};

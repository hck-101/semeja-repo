const { daerahDariAlamatLama } = require("../../src/lib/daerah-tempat.cjs");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.addColumn("tempat", "kota_kabupaten", { type: Sequelize.TEXT, allowNull: true }, { transaction });
      await queryInterface.addColumn("tempat", "provinsi", { type: Sequelize.TEXT, allowNull: true }, { transaction });

      const tempatLama = await queryInterface.select(null, "tempat", {
        attributes: ["id", "external_place_id", "alamat", "kecamatan"], transaction,
      });
      const kelompok = new Map();
      for (const tempat of tempatLama) {
        const { kotaKabupaten, provinsi } = tempat.external_place_id.startsWith("seed-")
          ? { kotaKabupaten: "Kota Administrasi Jakarta Selatan", provinsi: "DKI Jakarta" }
          : daerahDariAlamatLama(tempat.alamat, tempat.kecamatan);
        if (!kotaKabupaten && !provinsi) continue;

        const kunci = JSON.stringify([kotaKabupaten, provinsi]);
        if (!kelompok.has(kunci)) kelompok.set(kunci, { kotaKabupaten, provinsi, ids: [] });
        kelompok.get(kunci).ids.push(tempat.id);
      }
      for (const { kotaKabupaten, provinsi, ids } of kelompok.values()) {
        await queryInterface.bulkUpdate("tempat", { kota_kabupaten: kotaKabupaten, provinsi }, {
          id: { [Sequelize.Op.in]: ids },
        }, { transaction });
      }

      await queryInterface.addIndex("tempat", [Sequelize.fn("lower", Sequelize.col("kota_kabupaten"))], {
        name: "tempat_kota_kabupaten_idx", transaction,
      });
      await queryInterface.addIndex("tempat", [Sequelize.fn("lower", Sequelize.col("provinsi"))], {
        name: "tempat_provinsi_idx", transaction,
      });
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.removeIndex("tempat", "tempat_provinsi_idx", { transaction });
      await queryInterface.removeIndex("tempat", "tempat_kota_kabupaten_idx", { transaction });
      await queryInterface.removeColumn("tempat", "provinsi", { transaction });
      await queryInterface.removeColumn("tempat", "kota_kabupaten", { transaction });
    });
  },
};

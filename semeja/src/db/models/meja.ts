// Model tabel milik Dev 3: meja, meja_segmen, meja_peserta (kolom = migrasi di database/migrations)
import { randomBytes } from "node:crypto";
import { DataTypes, Model, type Sequelize } from "sequelize";
import type { MejaRow, PesertaRow, SegmenRow } from "@/lib/meja/rows";

export class Meja extends Model<MejaRow, Partial<MejaRow>> {}
export class MejaSegmen extends Model<SegmenRow, Partial<SegmenRow>> {}
export class MejaPeserta extends Model<PesertaRow, Partial<PesertaRow>> {}

const STATUS_MEJA = ["terjadwal", "berlangsung", "istirahat", "jeda", "selesai", "dibatalkan"];
const STATUS_SEGMEN = ["menunggu", "berjalan", "selesai", "dilewati"];
const AKTIVITAS = ["belajar_mandiri", "istirahat", "flashcard", "quiz", "presentasi", "bedah_soal", "diskusi"];

// Fungsi, bukan objek bersama: Sequelize mengubah objek definisi kolom yang dioper
const id = () => ({ type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 });
const dibuat = () => ({ type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW });

export function initMeja(sequelize: Sequelize) {
  Meja.init(
    {
      id: id(),
      grup_id: { type: DataTypes.UUID, allowNull: false },
      host_id: { type: DataTypes.UUID, allowNull: false },
      cohost_id: DataTypes.UUID,
      tempat_id: { type: DataTypes.UUID, allowNull: false },
      mapel: { type: DataTypes.TEXT, allowNull: false },
      topik: { type: DataTypes.TEXT, allowNull: false },
      mulai_rencana: { type: DataTypes.DATE, allowNull: false },
      selesai_rencana: { type: DataTypes.DATE, allowNull: false },
      patokan_teks: DataTypes.TEXT,
      patokan_foto_path: DataTypes.TEXT,
      suasana: DataTypes.TEXT,
      status: { type: DataTypes.ENUM(...STATUS_MEJA), allowNull: false, defaultValue: "terjadwal" },
      jam_mulai_at: DataTypes.DATE,
      istirahat_sejak: DataTypes.DATE,
      total_istirahat_detik: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      segmen_aktif_id: DataTypes.UUID,
      selesai_at: DataTypes.DATE,
      alasan_batal: DataTypes.TEXT,
      catatan_host: DataTypes.TEXT,
      qr_secret: { type: DataTypes.TEXT, allowNull: false, defaultValue: () => randomBytes(32).toString("hex") },
      created_at: dibuat(),
    },
    { sequelize, tableName: "meja" },
  );

  MejaSegmen.init(
    {
      id: id(),
      meja_id: { type: DataTypes.UUID, allowNull: false },
      urutan: { type: DataTypes.INTEGER, allowNull: false },
      aktivitas: { type: DataTypes.ENUM(...AKTIVITAS), allowNull: false },
      catatan: DataTypes.TEXT,
      durasi_rencana_menit: { type: DataTypes.INTEGER, allowNull: false },
      status: { type: DataTypes.ENUM(...STATUS_SEGMEN), allowNull: false, defaultValue: "menunggu" },
      mulai_at: DataTypes.DATE,
      selesai_at: DataTypes.DATE,
      jeda_detik: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: dibuat(),
    },
    { sequelize, tableName: "meja_segmen" },
  );

  MejaPeserta.init(
    {
      meja_id: { type: DataTypes.UUID, primaryKey: true },
      profile_id: { type: DataTypes.UUID, primaryKey: true },
      gabung_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      checkin_at: DataTypes.DATE,
      meja_detik_saat_checkin: DataTypes.INTEGER,
      pulang_at: DataTypes.DATE,
      durasi_detik: DataTypes.INTEGER,
      kalimat: DataTypes.TEXT,
      created_at: dibuat(),
    },
    { sequelize, tableName: "meja_peserta" },
  );
}

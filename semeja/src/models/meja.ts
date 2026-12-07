// Model tabel milik Dev 3: meja, meja_segmen, meja_peserta (kolom = db/migrations/20261207120000-create-meja.cjs)
import { randomBytes } from "node:crypto";
import { DataTypes, Model } from "sequelize";
import { AktivitasRundown, StatusMeja, StatusSegmen, SumberKonten } from "@/contracts";
import { sequelize } from "@/lib/db";
import type { MejaRow, PesertaRow, SegmenRow } from "@/lib/meja/rows";
import { Grup, Profile, Tempat } from "./terkait-meja";

export class Meja extends Model<MejaRow, Partial<MejaRow>> {}
export class MejaSegmen extends Model<SegmenRow, Partial<SegmenRow>> {}
export class MejaPeserta extends Model<PesertaRow, Partial<PesertaRow>> {}

// Fungsi, bukan objek bersama: Sequelize mengubah objek definisi kolom yang dioper
const id = () => ({ type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 });
const dibuat = () => ({ type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW });
const opsi = (tableName: string) => ({ sequelize, tableName, timestamps: false });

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
    status: { type: DataTypes.ENUM(...StatusMeja.options), allowNull: false, defaultValue: "terjadwal" },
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
  opsi("meja"),
);

MejaSegmen.init(
  {
    id: id(),
    meja_id: { type: DataTypes.UUID, allowNull: false },
    urutan: { type: DataTypes.INTEGER, allowNull: false },
    aktivitas: { type: DataTypes.ENUM(...AktivitasRundown.options), allowNull: false },
    catatan: DataTypes.TEXT,
    durasi_rencana_menit: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.ENUM(...StatusSegmen.options), allowNull: false, defaultValue: "menunggu" },
    mulai_at: DataTypes.DATE,
    selesai_at: DataTypes.DATE,
    jeda_detik: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    topik: DataTypes.TEXT,
    sumber_konten: DataTypes.ENUM(...SumberKonten.options),
    indeks_tampil: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: dibuat(),
  },
  opsi("meja_segmen"),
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
  opsi("meja_peserta"),
);

// Relasi untuk include di detail Meja
Meja.belongsTo(Grup, { as: "grup", foreignKey: "grup_id" });
Meja.belongsTo(Tempat, { as: "tempat", foreignKey: "tempat_id" });
Meja.belongsTo(Profile, { as: "host", foreignKey: "host_id" });
Meja.belongsTo(Profile, { as: "cohost", foreignKey: "cohost_id" });
Meja.hasMany(MejaSegmen, { as: "segmen", foreignKey: "meja_id" });
Meja.hasMany(MejaPeserta, { as: "peserta", foreignKey: "meja_id" });
MejaPeserta.belongsTo(Profile, { as: "profil", foreignKey: "profile_id" });

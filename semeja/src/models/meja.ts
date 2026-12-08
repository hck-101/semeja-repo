import { randomBytes } from "node:crypto";
import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from "sequelize";
import type { z } from "zod";
import type { AktivitasRundown, StatusMeja, StatusSegmen, SumberKonten } from "@/contracts/enums";
import { sequelize } from "@/lib/db";
import { Profile } from "./profile";

export class Meja extends Model<InferAttributes<Meja>, InferCreationAttributes<Meja>> {
  declare id: CreationOptional<string>;
  declare grup_id: string;
  declare host_id: string;
  declare cohost_id: CreationOptional<string | null>;
  declare tempat_id: string;
  declare mapel: string;
  declare topik: string;
  declare mulai_rencana: Date;
  declare selesai_rencana: Date;
  declare patokan_teks: CreationOptional<string | null>;
  declare patokan_foto_path: CreationOptional<string | null>;
  declare suasana: CreationOptional<string | null>;
  declare status: CreationOptional<StatusMeja>;
  declare jam_mulai_at: CreationOptional<Date | null>;
  declare istirahat_sejak: CreationOptional<Date | null>;
  declare total_istirahat_detik: CreationOptional<number>;
  declare segmen_aktif_id: CreationOptional<string | null>;
  declare selesai_at: CreationOptional<Date | null>;
  declare alasan_batal: CreationOptional<string | null>;
  declare catatan_host: CreationOptional<string | null>;
  declare ringkasan_ai: CreationOptional<string | null>; // Dev 5 · ringkasan materi AI (P2)
  declare qr_secret: CreationOptional<string>;
  declare created_at: CreationOptional<Date>;
  declare host?: NonAttribute<Profile>;
  declare cohost?: NonAttribute<Profile | null>;
  declare segmen?: NonAttribute<MejaSegmen[]>;
  declare peserta?: NonAttribute<MejaPeserta[]>;
}

export class MejaSegmen extends Model<InferAttributes<MejaSegmen>, InferCreationAttributes<MejaSegmen>> {
  declare id: CreationOptional<string>;
  declare meja_id: string;
  declare urutan: number;
  declare aktivitas: AktivitasRundown;
  declare catatan: CreationOptional<string | null>;
  declare durasi_rencana_menit: number;
  declare status: CreationOptional<StatusSegmen>;
  declare mulai_at: CreationOptional<Date | null>;
  declare selesai_at: CreationOptional<Date | null>;
  declare jeda_detik: CreationOptional<number>;
  declare topik: CreationOptional<string | null>;
  declare sumber_konten: CreationOptional<z.infer<typeof SumberKonten> | null>;
  declare indeks_tampil: CreationOptional<number>;
  declare created_at: CreationOptional<Date>;
}

export class MejaPeserta extends Model<InferAttributes<MejaPeserta>, InferCreationAttributes<MejaPeserta>> {
  declare meja_id: string;
  declare profile_id: string;
  declare gabung_at: CreationOptional<Date>;
  declare checkin_at: CreationOptional<Date | null>;
  declare meja_detik_saat_checkin: CreationOptional<number | null>;
  declare pulang_at: CreationOptional<Date | null>;
  declare durasi_detik: CreationOptional<number | null>;
  declare kalimat: CreationOptional<string | null>;
  declare created_at: CreationOptional<Date>;
  declare profil?: NonAttribute<Profile>;
}

Meja.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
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
    status: { type: "status_meja", allowNull: false, defaultValue: "terjadwal" },
    jam_mulai_at: DataTypes.DATE,
    istirahat_sejak: DataTypes.DATE,
    total_istirahat_detik: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    segmen_aktif_id: DataTypes.UUID,
    selesai_at: DataTypes.DATE,
    alasan_batal: DataTypes.TEXT,
    catatan_host: DataTypes.TEXT,
    ringkasan_ai: DataTypes.TEXT,
    qr_secret: { type: DataTypes.TEXT, allowNull: false, defaultValue: () => randomBytes(32).toString("hex") },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  {
    sequelize,
    tableName: "meja",
    timestamps: false,
    // qr_secret tidak ikut terbaca kecuali lewat Meja.scope("qr")
    defaultScope: { attributes: { exclude: ["qr_secret"] } },
    scopes: { qr: { attributes: { include: ["qr_secret"] } } },
  },
);

MejaSegmen.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    meja_id: { type: DataTypes.UUID, allowNull: false },
    urutan: { type: DataTypes.INTEGER, allowNull: false },
    aktivitas: { type: "aktivitas_rundown", allowNull: false },
    catatan: DataTypes.TEXT,
    durasi_rencana_menit: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: "status_segmen", allowNull: false, defaultValue: "menunggu" },
    mulai_at: DataTypes.DATE,
    selesai_at: DataTypes.DATE,
    jeda_detik: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    topik: DataTypes.TEXT,
    sumber_konten: { type: "sumber_konten" },
    indeks_tampil: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: "meja_segmen", timestamps: false },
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
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  },
  { sequelize, tableName: "meja_peserta", timestamps: false },
);

Meja.belongsTo(Profile, { as: "host", foreignKey: "host_id" });
Meja.belongsTo(Profile, { as: "cohost", foreignKey: "cohost_id" });
Meja.hasMany(MejaSegmen, { as: "segmen", foreignKey: "meja_id" });
Meja.hasMany(MejaPeserta, { as: "peserta", foreignKey: "meja_id" });
MejaSegmen.belongsTo(Meja, { as: "meja", foreignKey: "meja_id" });
MejaPeserta.belongsTo(Meja, { as: "meja", foreignKey: "meja_id" });
MejaPeserta.belongsTo(Profile, { as: "profil", foreignKey: "profile_id" });

import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes, type NonAttribute } from "sequelize";
import type { Sesi } from "@/contracts/akun";
import { sequelize } from "@/lib/db";
import { Meja } from "./meja";
import { Profile } from "./profile";
import { Topic } from "./topic";

export class StudySession extends Model<InferAttributes<StudySession>, InferCreationAttributes<StudySession>> {
  declare id: CreationOptional<string>;
  declare profile_id: string;
  declare sumber: Sesi["sumber"];
  declare topic_id: string | null;
  declare meja_id: string | null;
  declare mode: Sesi["mode"];
  declare durasi_rencana_menit: number | null;
  declare mulai_at: CreationOptional<Date>;
  declare selesai_at: Date | null;
  declare durasi_detik: number | null;
  declare topic?: NonAttribute<Pick<Topic, "id" | "nama"> | null>;
  declare meja?: NonAttribute<Pick<Meja, "topik"> | null>;
}

StudySession.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    profile_id: { type: DataTypes.UUID, allowNull: false },
    sumber: { type: "sumber_sesi", allowNull: false },
    topic_id: DataTypes.UUID,
    meja_id: DataTypes.UUID,
    mode: { type: "mode_timer" },
    durasi_rencana_menit: DataTypes.INTEGER,
    mulai_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    selesai_at: DataTypes.DATE,
    durasi_detik: DataTypes.INTEGER,
  },
  { sequelize, tableName: "study_sessions", timestamps: false },
);

StudySession.belongsTo(Profile, { as: "profile", foreignKey: "profile_id", onDelete: "CASCADE" });
StudySession.belongsTo(Topic, { as: "topic", foreignKey: "topic_id", onDelete: "SET NULL" });
StudySession.belongsTo(Meja, { as: "meja", foreignKey: "meja_id", onDelete: "SET NULL" });

export function keSesi(sesi: StudySession): Sesi {
  return {
    id: sesi.id,
    sumber: sesi.sumber,
    topicId: sesi.topic_id,
    mejaId: sesi.meja_id,
    mode: sesi.mode,
    durasiRencanaMenit: sesi.durasi_rencana_menit,
    mulaiAt: sesi.mulai_at.toISOString(),
    selesaiAt: sesi.selesai_at?.toISOString() ?? null,
    durasiDetik: sesi.durasi_detik,
  };
}

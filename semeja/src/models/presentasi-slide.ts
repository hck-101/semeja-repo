import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import { sequelize } from "@/lib/db";
import { MejaSegmen } from "./meja";

export class PresentasiSlide extends Model<InferAttributes<PresentasiSlide>, InferCreationAttributes<PresentasiSlide>> {
  declare id: CreationOptional<string>;
  declare segmen_id: string;
  declare urutan: number;
  declare judul: string;
  declare poin: string[];
  declare catatan_pembicara: string | null;
}

PresentasiSlide.init({
  id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
  segmen_id: { type: DataTypes.UUID, allowNull: false },
  urutan: { type: DataTypes.INTEGER, allowNull: false },
  judul: { type: DataTypes.TEXT, allowNull: false },
  poin: { type: DataTypes.JSONB, allowNull: false },
  catatan_pembicara: DataTypes.TEXT,
}, { sequelize, tableName: "presentasi_slide", timestamps: false });

PresentasiSlide.belongsTo(MejaSegmen, { as: "segmen", foreignKey: "segmen_id", onDelete: "CASCADE" });

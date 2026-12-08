import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes } from "sequelize";
import type { Topik } from "@/contracts/akun";
import { sequelize } from "@/lib/db";
import { Profile } from "./profile";

export class Topic extends Model<InferAttributes<Topic>, InferCreationAttributes<Topic>> {
  declare id: CreationOptional<string>;
  declare profile_id: string;
  declare nama: string;
  declare warna: CreationOptional<string>;
  declare urutan: CreationOptional<number>;
}

Topic.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    profile_id: { type: DataTypes.UUID, allowNull: false },
    nama: { type: DataTypes.STRING(40), allowNull: false },
    warna: { type: DataTypes.STRING(7), allowNull: false, defaultValue: "#6DCCBD" },
    urutan: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { sequelize, tableName: "topics", timestamps: false },
);

Topic.belongsTo(Profile, { as: "profile", foreignKey: "profile_id", onDelete: "CASCADE" });

export function keTopik({ id, nama, warna, urutan }: Topic): Topik {
  return { id, nama, warna, urutan };
}

import { DataTypes, Model, type CreationOptional, type InferAttributes, type InferCreationAttributes, type NonAttribute } from "sequelize";
import { sequelize } from "@/lib/db";

export class Profile extends Model<InferAttributes<Profile>, InferCreationAttributes<Profile>> {
  declare id: string;
  declare nama: string;
  declare username: string;
  declare tanggal_lahir: string;
  declare pendidikan: string | null;
  declare bio: string | null;
  declare minat?: NonAttribute<Minat[]>;
}

export class Minat extends Model<InferAttributes<Minat>, InferCreationAttributes<Minat>> {
  declare id: CreationOptional<string>;
  declare nama: string;
}

export class ProfileMinat extends Model<InferAttributes<ProfileMinat>, InferCreationAttributes<ProfileMinat>> {
  declare profile_id: string;
  declare minat_id: string;
}

Profile.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true },
    nama: { type: DataTypes.STRING(60), allowNull: false },
    username: { type: DataTypes.STRING(20), allowNull: false, unique: true },
    tanggal_lahir: { type: DataTypes.DATEONLY, allowNull: false },
    pendidikan: DataTypes.STRING(60),
    bio: DataTypes.STRING(160),
  },
  { sequelize, tableName: "profiles", timestamps: false },
);

Minat.init(
  {
    id: { type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 },
    nama: { type: DataTypes.TEXT, allowNull: false, unique: true },
  },
  { sequelize, tableName: "minat", timestamps: false },
);

ProfileMinat.init(
  {
    profile_id: { type: DataTypes.UUID, primaryKey: true },
    minat_id: { type: DataTypes.UUID, primaryKey: true },
  },
  { sequelize, tableName: "profile_minat", timestamps: false },
);

Profile.belongsToMany(Minat, {
  as: "minat",
  through: ProfileMinat,
  foreignKey: "profile_id",
  otherKey: "minat_id",
});
Minat.belongsToMany(Profile, {
  as: "profiles",
  through: ProfileMinat,
  foreignKey: "minat_id",
  otherKey: "profile_id",
});

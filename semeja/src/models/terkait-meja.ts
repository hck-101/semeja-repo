// Sementara: model ringkas tabel dev lain yang dibaca fitur Meja; ganti import ke model pemiliknya begitu ada di development
import { DataTypes, Model } from "sequelize";
import { sequelize } from "@/lib/db";

export class Profile extends Model {}
export class Grup extends Model {}
export class GrupAnggota extends Model {}
export class GrupPermintaan extends Model {}
export class GrupPembekuan extends Model {}
export class Blokir extends Model {}
export class Tempat extends Model {}
export class RakItem extends Model {}
export class MejaMateri extends Model {}
export class Flashcard extends Model {}
export class QuizSoal extends Model {}
export class PresentasiSlide extends Model {}
export class BedahSoalItem extends Model {}
export class DiskusiPemantik extends Model {}

// Fungsi, bukan objek bersama: Sequelize mengubah objek definisi kolom yang dioper
const id = () => ({ type: DataTypes.UUID, primaryKey: true, defaultValue: DataTypes.UUIDV4 });
const kunci = () => ({ type: DataTypes.UUID, primaryKey: true });
const opsi = (tableName: string) => ({ sequelize, tableName, timestamps: false });
const kontenSegmen = () => ({ id: id(), segmen_id: DataTypes.UUID });

Profile.init({ id: id(), username: DataTypes.TEXT, nama: DataTypes.TEXT }, opsi("profiles"));
Grup.init({ id: id(), nama: DataTypes.TEXT, visibilitas: DataTypes.TEXT }, opsi("grup"));
GrupAnggota.init({ grup_id: kunci(), profile_id: kunci(), peran: DataTypes.TEXT, boleh_buka_meja: DataTypes.BOOLEAN }, opsi("grup_anggota"));
GrupPermintaan.init({ id: id(), grup_id: DataTypes.UUID, profile_id: DataTypes.UUID, status: DataTypes.TEXT }, opsi("grup_permintaan"));
GrupPembekuan.init(
  { id: id(), grup_id: DataTypes.UUID, profile_id: DataTypes.UUID, sampai: DataTypes.DATE, dibatalkan_at: DataTypes.DATE },
  opsi("grup_pembekuan"),
);
Blokir.init({ pemblokir_id: kunci(), diblokir_id: kunci() }, opsi("blokir"));
Tempat.init(
  {
    id: id(),
    external_place_id: DataTypes.TEXT,
    nama: DataTypes.TEXT,
    alamat: DataTypes.TEXT,
    lokasi: DataTypes.GEOGRAPHY("POINT", 4326),
    tipe_utama: DataTypes.TEXT,
    is_publik: DataTypes.BOOLEAN,
    kecamatan: DataTypes.TEXT,
    kecamatan_pusat: DataTypes.GEOGRAPHY("POINT", 4326),
  },
  opsi("tempat"),
);
RakItem.init(
  { id: id(), grup_id: DataTypes.UUID, jenis: DataTypes.TEXT, judul: DataTypes.TEXT, url: DataTypes.TEXT, storage_path: DataTypes.TEXT, mime: DataTypes.TEXT },
  opsi("rak_item"),
);
MejaMateri.init({ meja_id: kunci(), rak_item_id: kunci(), urutan: DataTypes.INTEGER }, opsi("meja_materi"));
MejaMateri.belongsTo(RakItem, { as: "rak", foreignKey: "rak_item_id" });
Flashcard.init(kontenSegmen(), opsi("flashcards"));
QuizSoal.init(kontenSegmen(), opsi("quiz_soal"));
PresentasiSlide.init(kontenSegmen(), opsi("presentasi_slide"));
BedahSoalItem.init(kontenSegmen(), opsi("bedah_soal_item"));
DiskusiPemantik.init(kontenSegmen(), opsi("diskusi_pemantik"));

import "server-only";
import type { Transaction } from "sequelize";
import { Meja, MejaSegmen } from "@/models/meja";
import { PresentasiSlide } from "@/models/presentasi-slide";
import { HttpError } from "./api";
import { ambilBedahSoal, ambilPemantik } from "./bedah-diskusi";

export async function kunciMejaDanSegmen(segmenId: string, transaction: Transaction) {
  const awal = await MejaSegmen.findByPk(segmenId, { attributes: ["meja_id"], transaction });
  if (!awal) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  // Aksi Meja juga mengunci Meja sebelum mengubah segmennya.
  const meja = await Meja.findByPk(awal.meja_id, { transaction, lock: transaction.LOCK.UPDATE });
  const segmen = await MejaSegmen.findOne({
    where: { id: segmenId, meja_id: awal.meja_id }, transaction, lock: transaction.LOCK.UPDATE,
  });
  if (!meja || !segmen) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan.");
  return { meja, segmen };
}

export async function jumlahKontenPenampil(segmen: MejaSegmen, transaction: Transaction) {
  const { aktivitas, id } = segmen;
  switch (aktivitas) {
    case "presentasi": return PresentasiSlide.count({ where: { segmen_id: id }, transaction });
    case "bedah_soal": return (await ambilBedahSoal(id, "peserta", transaction)).length;
    case "diskusi": return (await ambilPemantik(id, transaction)).length;
    default: throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini tidak memakai penampil tersinkron.");
  }
}

import "server-only";
import type { Transaction } from "sequelize";
import type { Slide, SlideInput } from "@/contracts/challenge";
import { PresentasiSlide } from "@/models/presentasi-slide";
import type { PeranKonten } from "./bedah-diskusi";

export async function ambilSlidePresentasi(segmenId: string, peran: PeranKonten, transaction?: Transaction): Promise<Slide[]> {
  const baris = await PresentasiSlide.findAll({
    where: { segmen_id: segmenId },
    attributes: { exclude: peran === "peserta" ? ["catatan_pembicara"] : [] },
    order: [["urutan", "ASC"]],
    transaction,
  });
  return baris.map((slide) => ({
    id: slide.id,
    urutan: slide.urutan,
    judul: slide.judul,
    poin: slide.poin,
    catatanPembicara: peran === "host" ? slide.catatan_pembicara : null,
  }));
}

export async function gantiSlidePresentasi(segmenId: string, slide: SlideInput[], transaction: Transaction) {
  await PresentasiSlide.destroy({ where: { segmen_id: segmenId }, transaction });
  await PresentasiSlide.bulkCreate(slide.map((item, index) => ({
    segmen_id: segmenId,
    urutan: index + 1,
    judul: item.judul,
    poin: item.poin,
    catatan_pembicara: item.catatanPembicara || null,
  })), { transaction });
}

// Menyusun perubahan Meja dari body PATCH /api/meja/:id (fungsi murni, tanpa database)
import type { z } from "zod";
import type { SegmenRencana, UbahMejaBody } from "@/contracts";
import { hitungSelesaiRencana } from "./mapper";
import type { MejaRow, SegmenRow } from "./rows";

type BodyUbah = z.infer<typeof UbahMejaBody>;

export const MAKS_TOTAL_MENIT = 12 * 60;

// Kolom meja yang boleh diubah lewat PATCH
export type KolomUbahMeja = Partial<
  Pick<MejaRow, "mapel" | "topik" | "mulai_rencana" | "selesai_rencana" | "tempat_id" | "patokan_teks" | "patokan_foto_path" | "suasana" | "cohost_id">
>;

// undefined = tidak diubah, null = dikosongkan; selesai_rencana dihitung ulang jika jam mulai atau rundown berubah
export function kolomUbahMeja(body: BodyUbah, meja: MejaRow, segmenLama: SegmenRow[]): KolomUbahMeja {
  const kolom: KolomUbahMeja = {};
  if (body.mapel !== undefined) kolom.mapel = body.mapel;
  if (body.topik !== undefined) kolom.topik = body.topik;
  if (body.mulaiRencana !== undefined) kolom.mulai_rencana = body.mulaiRencana;
  if (body.tempatId !== undefined) kolom.tempat_id = body.tempatId;
  if (body.patokanTeks !== undefined) kolom.patokan_teks = body.patokanTeks;
  if (body.patokanFotoPath !== undefined) kolom.patokan_foto_path = body.patokanFotoPath;
  if (body.suasana !== undefined) kolom.suasana = body.suasana;
  if (body.cohostId !== undefined) kolom.cohost_id = body.cohostId;

  if (body.mulaiRencana !== undefined || body.segmen !== undefined) {
    const segmen: Pick<SegmenRencana, "durasiRencanaMenit">[] =
      body.segmen ?? segmenLama.map((s) => ({ durasiRencanaMenit: s.durasi_rencana_menit }));
    kolom.selesai_rencana = hitungSelesaiRencana(body.mulaiRencana ?? meja.mulai_rencana, segmen);
  }
  return kolom;
}

// Total durasi rundown dalam menit
export function totalMenit(segmen: { durasiRencanaMenit: number }[]): number {
  return segmen.reduce((n, s) => n + s.durasiRencanaMenit, 0);
}

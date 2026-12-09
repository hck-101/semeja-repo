import { z } from "zod";
import { ProfilRingkas } from "./akun";
import { Timestamp } from "./common";

export const KAPASITAS_LIGA = 20;
export const NAMA_TINGKAT_LIGA = ["Perunggu", "Perak", "Emas"] as const;

const BarisLiga = z.object({
  peringkat: z.number().int().positive(),
  profil: ProfilRingkas,
  detik: z.number().int().nonnegative(),
  bertambahSampai: Timestamp.nullable(),
  isSaya: z.boolean(),
});

export const LigaMingguan = z.object({
  mulaiAt: Timestamp,
  berakhirAt: Timestamp,
  diukurAt: Timestamp,
  kelompok: z.object({
    tingkat: z.number().int().min(1).max(NAMA_TINGKAT_LIGA.length),
    jumlahPeserta: z.number().int().min(1).max(KAPASITAS_LIGA),
    kuotaNaik: z.number().int().nonnegative(),
    kuotaTurun: z.number().int().nonnegative(),
    peringkat: z.array(BarisLiga).max(KAPASITAS_LIGA),
  }).nullable(),
});
export type LigaMingguan = z.infer<typeof LigaMingguan>;

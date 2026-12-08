import "server-only";
import type { z } from "zod";
import type { RentangWaktu } from "@/contracts/enums";

const SATU_JAM_MS = 60 * 60 * 1000;
const SATU_HARI_MS = 24 * SATU_JAM_MS;
const SELISIH_WIB_MS = 7 * SATU_JAM_MS;

export type Rentang = { mulai: Date; selesai: Date };

function tengahMalamWib(now: Date): Date {
  const wib = new Date(now.getTime() + SELISIH_WIB_MS);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) - SELISIH_WIB_MS);
}

/**
 * Rentang mulai_rencana untuk Meja terjadwal. Meja yang sedang berjalan selalu ikut tampil di semua pilihan waktu,
 * jadi "sekarang" sengaja memakai rentang kosong.
 */
export function rentangWaktu(waktu: z.infer<typeof RentangWaktu>, now: Date): Rentang {
  if (waktu === "sekarang") return { mulai: now, selesai: now };
  if (waktu === "minggu_ini") return { mulai: now, selesai: new Date(now.getTime() + 7 * SATU_HARI_MS) };
  const mulai = tengahMalamWib(now);
  return { mulai, selesai: new Date(mulai.getTime() + SATU_HARI_MS) };
}

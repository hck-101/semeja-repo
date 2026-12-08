import type { BedahSoalItem } from "@/contracts/bedah-diskusi";
import type { MejaRealtimeEvent } from "@/contracts/meja";

export type JawabanDibukaEvent = Extract<MejaRealtimeEvent, { tipe: "jawaban_dibuka" }>;

/**
 * Pasang jawaban yang baru dibuka ke daftar soal. Dipakai untuk respons tombol Host dan untuk event
 * `jawaban_dibuka` di HP peserta; event untuk segmen lain diabaikan supaya satu channel Meja aman dipakai bersama.
 */
export function terapkanJawabanDibuka(
  item: BedahSoalItem[],
  segmenId: string,
  event: Pick<JawabanDibukaEvent, "segmenId" | "itemId" | "jawaban">,
): BedahSoalItem[] {
  if (event.segmenId !== segmenId) return item;
  return item.map((soal) => (soal.id === event.itemId ? { ...soal, jawaban: event.jawaban, dibuka: true } : soal));
}

// Jumlah item konten per segmen Challenge (tabel konten milik Dev 5, Dev 1, Dev 4; ADR-0015)
import "server-only";
import type { AktivitasRundown } from "@/contracts";
import { BedahSoalItem, DiskusiPemantik, Flashcard, PresentasiSlide, QuizSoal } from "@/models/terkait-meja";
import type { SegmenRow } from "./rows";

const TABEL_KONTEN: [AktivitasRundown, typeof Flashcard][] = [
  ["flashcard", Flashcard],
  ["quiz", QuizSoal],
  ["presentasi", PresentasiSlide],
  ["bedah_soal", BedahSoalItem],
  ["diskusi", DiskusiPemantik],
];

// Map segmenId -> jumlah konten; tabel hanya ditanya jika ada segmen dengan aktivitas itu
export async function hitungJumlahKonten(segmen: SegmenRow[]): Promise<Map<string, number>> {
  const jumlah = new Map<string, number>();
  await Promise.all(
    TABEL_KONTEN.map(async ([aktivitas, model]) => {
      const ids = segmen.filter((s) => s.aktivitas === aktivitas).map((s) => s.id);
      if (ids.length === 0) return;
      const hasil = (await model.count({ where: { segmen_id: ids }, group: ["segmen_id"] })) as unknown as { segmen_id: string; count: number }[];
      for (const { segmen_id, count } of hasil) jumlah.set(segmen_id, Number(count));
    }),
  );
  return jumlah;
}

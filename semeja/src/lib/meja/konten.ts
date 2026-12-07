// Jumlah kartu/soal per segmen Flashcard/Quiz (tabel flashcards & quiz_soal milik Dev 5)
import "server-only";
import { db } from "@/db";
import type { SegmenRow } from "./rows";

// Map segmenId -> jumlah konten; tabel hanya ditanya jika ada segmen dengan aktivitas itu
export async function hitungJumlahKonten(segmen: SegmenRow[]): Promise<Map<string, number>> {
  const { Flashcard, QuizSoal } = db();
  const jumlah = new Map<string, number>();
  const hitung = async (model: typeof Flashcard | typeof QuizSoal, aktivitas: "flashcard" | "quiz") => {
    const ids = segmen.filter((s) => s.aktivitas === aktivitas).map((s) => s.id);
    if (ids.length === 0) return;
    const hasil = (await model.count({ where: { segmen_id: ids }, group: ["segmen_id"] })) as unknown as { segmen_id: string; count: number }[];
    for (const { segmen_id, count } of hasil) jumlah.set(segmen_id, Number(count));
  };
  await Promise.all([hitung(Flashcard, "flashcard"), hitung(QuizSoal, "quiz")]);
  return jumlah;
}

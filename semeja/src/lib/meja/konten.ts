// Jumlah kartu/soal per segmen Flashcard/Quiz (tabel flashcards & quiz_soal milik Dev 5)
import "server-only";
import { supabaseAdmin as db } from "@/lib/supabase-admin";
import type { SegmenRow } from "./rows";

// Map segmenId -> jumlah konten; tabel hanya ditanya jika ada segmen dengan aktivitas itu
export async function hitungJumlahKonten(segmen: SegmenRow[]): Promise<Map<string, number>> {
  const jumlah = new Map<string, number>();
  const hitung = async (tabel: "flashcards" | "quiz_soal", aktivitas: "flashcard" | "quiz") => {
    const ids = segmen.filter((s) => s.aktivitas === aktivitas).map((s) => s.id);
    if (ids.length === 0) return;
    const { data, error } = await db.from(tabel).select("segmen_id").in("segmen_id", ids);
    if (error) throw error;
    for (const { segmen_id } of data as { segmen_id: string }[]) jumlah.set(segmen_id, (jumlah.get(segmen_id) ?? 0) + 1);
  };
  await Promise.all([hitung("flashcards", "flashcard"), hitung("quiz_soal", "quiz")]);
  return jumlah;
}

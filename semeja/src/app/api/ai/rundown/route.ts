import { z } from "zod";
import { AiRundownBody } from "@/contracts/moderasi";
import { adalahChallenge, SegmenRencana } from "@/contracts/meja";
import { mintaTerstruktur } from "@/lib/ai";
import { handle, ok, parseBody, requireUser } from "@/lib/api";

/**
 * POST /api/ai/rundown — saran rundown dari AI untuk form Buka Meja (P2).
 * Hasilnya draf: Host mengedit dulu, lalu tersimpan saat Meja diterbitkan.
 */
// shortcut: belum ada batas jumlah panggilan AI per pengguna; tambahkan rate limit kalau kuota Gemini mulai habis.
export const POST = handle(async (req: Request) => {
  await requireUser(req); // Meja belum ada saat rundown disusun, jadi cukup cek login
  const body = await parseBody(req, AiRundownBody);

  const prompt = `Susun rundown belajar kelompok tatap muka.
Topik utama: ${JSON.stringify(body.topik)}
Total durasi: ${body.durasiMenit} menit${body.suasana ? `\nSuasana yang diinginkan: ${body.suasana}` : ""}

Aktivitas yang boleh dipakai:
- belajar_mandiri: belajar sendiri-sendiri
- istirahat: jeda (pakai kalau total di atas 90 menit)
- flashcard: hafalan istilah dengan kartu
- quiz: kuis pilihan ganda
- presentasi: satu orang memaparkan materi
- bedah_soal: membahas soal bersama
- diskusi: diskusi dengan pertanyaan pemantik

Aturan:
- 2 sampai 8 segmen, durasi tiap segmen 5–240 menit, jumlah semua durasi = ${body.durasiMenit} menit.
- Segmen selain belajar_mandiri dan istirahat wajib punya "topik" (subtopik materi yang spesifik dan terkait langsung dengan topik utama, maks 120 karakter).
- Untuk Flashcard, Quiz, dan Bedah Soal, sebutkan materi yang akan dipelajari pada "topik" segmen. Judul seperti "Kuis Cepat Pemahaman Topik" terlalu umum.
- "catatan" berisi arahan singkat untuk Host (maks 200 karakter) atau null.
- Tulis topik segmen dan catatan dalam bahasa Indonesia. Jawab HANYA dengan JSON.

Format: {"segmen":[{"aktivitas":"diskusi","durasiRencanaMenit":15,"topik":"...","catatan":"..."}]}`;

  const skema = z.object({
    segmen: z
      .array(SegmenRencana)
      .min(1)
      .max(12)
      // AI kadang meleset menjumlah; selisih ≤10% diterima karena Host melihat totalnya dan bisa mengedit
      .refine((s) => Math.abs(s.reduce((n, x) => n + x.durasiRencanaMenit, 0) - body.durasiMenit) <= body.durasiMenit * 0.1),
  });
  const { segmen } = await mintaTerstruktur(prompt, skema);

  // Challenge wajib bertopik (BuatMejaBody); aktivitas lain tidak boleh membawa topik.
  return ok({
    segmen: segmen.map((s) => ({ ...s, topik: adalahChallenge(s.aktivitas) ? s.topik || body.topik : null })),
  });
});

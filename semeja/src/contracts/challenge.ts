/**
 * Kontrak Dev 5: konten Challenge untuk segmen Flashcard dan Quiz (ADR-0013).
 * Presentasi, Bedah soal, dan Diskusi tidak punya konten: hanya timer segmen.
 *
 * Aturan kunci:
 * - Flashcard: dibuat manual atau AI, FINAL setelah disimpan. Tidak ada edit; hanya hapus seluruh set lalu buat ulang,
 *   selama segmen masih "menunggu".
 * - Quiz: manual atau draf AI yang bisa diedit; boleh diganti selama segmen "menunggu", terkunci setelah segmen mulai.
 *   Peserta yang sudah check-in menjawab saat segmen "berjalan"; quiz ditutup saat segmen selesai/dilewati,
 *   lalu skor semua peserta dan pembahasan terbuka.
 */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { SumberKonten } from "./enums";

// ---------- Flashcard ----------

export const KartuInput = z.object({
  depan: z.string().min(1).max(300),
  belakang: z.string().min(1).max(500),
});

export const Kartu = KartuInput.extend({
  id: Id,
  urutan: z.number().int(),
});
export type Kartu = z.infer<typeof Kartu>;

/** GET /api/segmen/:segmenId/flashcards */
export const SetFlashcard = z.object({
  segmenId: Id,
  sumber: SumberKonten,
  kartu: z.array(Kartu),
  dibuatAt: Timestamp,
});
export type SetFlashcard = z.infer<typeof SetFlashcard>;

/** POST /api/segmen/:segmenId/flashcards — simpan manual. Set yang sudah ada harus dihapus dulu (CONTENT_LOCKED). */
export const SimpanFlashcardBody = z.object({
  kartu: z.array(KartuInput).min(1).max(50),
});

/** POST /api/segmen/:segmenId/flashcards/generate (P1) — hasil AI langsung disimpan sebagai final. */
export const GenerateFlashcardBody = z.object({
  topik: z.string().min(3).max(200),
  jumlah: z.number().int().min(5).max(30).default(10),
});

// ---------- Quiz ----------

export const SoalInput = z
  .object({
    pertanyaan: z.string().min(1).max(500),
    pilihan: z.array(z.string().min(1).max(200)).min(2).max(4),
    jawabanBenar: z.number().int().min(0).max(3), // indeks di `pilihan`
    pembahasan: z.string().max(1000).nullable().default(null),
  })
  .refine((s) => s.jawabanBenar < s.pilihan.length, {
    message: "jawabanBenar harus menunjuk salah satu pilihan",
    path: ["jawabanBenar"],
  });
export type SoalInput = z.infer<typeof SoalInput>;

/** Soal lengkap dengan kunci: untuk Host/co-host, dan untuk semua peserta setelah quiz ditutup. */
export const Soal = z.object({
  id: Id,
  urutan: z.number().int(),
  pertanyaan: z.string(),
  pilihan: z.array(z.string()),
  jawabanBenar: z.number().int(),
  pembahasan: z.string().nullable(),
});
export type Soal = z.infer<typeof Soal>;

/** Soal untuk peserta saat quiz masih terbuka: TANPA kunci dan pembahasan. */
export const SoalPeserta = Soal.omit({ jawabanBenar: true, pembahasan: true }).extend({
  jawabanSaya: z.number().int().nullable(), // null = belum dijawab
});
export type SoalPeserta = z.infer<typeof SoalPeserta>;

/**
 * GET /api/segmen/:segmenId/quiz
 * Bentuk respons bergantung pada peran dan status segmen.
 */
export const QuizRespons = z.discriminatedUnion("tampilan", [
  /** Host/co-host: kapan saja. `terkunci` = segmen sudah mulai. */
  z.object({ tampilan: z.literal("host"), sumber: SumberKonten.nullable(), terkunci: z.boolean(), soal: z.array(Soal) }),
  /** Peserta yang sudah check-in, saat segmen berjalan. */
  z.object({ tampilan: z.literal("peserta"), soal: z.array(SoalPeserta) }),
]);
export type QuizRespons = z.infer<typeof QuizRespons>;

/** PUT /api/segmen/:segmenId/quiz — mengganti seluruh soal; hanya saat segmen "menunggu". */
export const SimpanQuizBody = z.object({
  sumber: SumberKonten.default("manual"), // "ai" jika berasal dari draf generate, walau sudah diedit
  soal: z.array(SoalInput).min(1).max(30),
});

/** POST /api/segmen/:segmenId/quiz/generate (P1) — mengembalikan DRAF (belum disimpan) untuk diedit Host. */
export const GenerateQuizBody = z.object({
  topik: z.string().min(3).max(200),
  jumlah: z.number().int().min(5).max(20).default(10),
});
export const GenerateQuizRespons = z.object({ draf: z.array(SoalInput) });

/** POST /api/segmen/:segmenId/quiz/jawab — sekali per soal. Respons sengaja tidak memberi tahu benar/salah. */
export const JawabBody = z.object({
  soalId: Id,
  pilihan: z.number().int().min(0).max(3),
});
export const JawabRespons = z.object({
  terjawab: z.number().int(), // jumlah soal yang sudah saya jawab
  total: z.number().int(),
});

/** GET /api/segmen/:segmenId/quiz/hasil — setelah segmen selesai/dilewati. */
export const HasilQuiz = z.object({
  segmenId: Id,
  totalSoal: z.number().int(),
  /** Diurutkan dari skor tertinggi; seri diurutkan dari yang lebih dulu menyelesaikan. */
  skor: z.array(
    z.object({
      peringkat: z.number().int(),
      profil: ProfilRingkas,
      benar: z.number().int(),
      isSaya: z.boolean(),
    }),
  ),
  soal: z.array(Soal.extend({ jawabanSaya: z.number().int().nullable() })),
});
export type HasilQuiz = z.infer<typeof HasilQuiz>;

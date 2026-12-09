/**
 * Kontrak Dev 5: konten lima Challenge (ADR-0015). Satu endpoint untuk semua aktivitas:
 *   GET /api/segmen/:segmenId/konten → KontenSegmen
 *   PUT /api/segmen/:segmenId/konten → body SimpanKontenBody, mengganti semua item segmen
 * Bedah soal & Diskusi skemanya milik Dev 4 (bedah-diskusi.ts); Presentasi milik Dev 1.
 */
import { z } from "zod";
import { Id, Timestamp } from "./common";
import { ProfilRingkas } from "./akun";
import { SumberKonten, type StatusMeja } from "./enums";
import { KontenBedahSoal, KontenDiskusi, SimpanBedahSoalBody, SimpanDiskusiBody } from "./bedah-diskusi";

// ---------- Batas edit ----------

/** Konten seluruh Meja terkunci begitu Meja dimulai atau jam mulai rencana sudah lewat. */
export function kontenTerkunci(meja: { status: StatusMeja; mulaiRencana: string | Date }, now: number = Date.now()): boolean {
  return meja.status !== "terjadwal" || now >= new Date(meja.mulaiRencana).getTime();
}

// ---------- Flashcard ----------

export const KartuInput = z.object({
  depan: z.string().trim().min(1).max(300),
  belakang: z.string().trim().min(1).max(500),
});

export const Kartu = KartuInput.extend({ id: Id, urutan: z.number().int() });
export type Kartu = z.infer<typeof Kartu>;

export const SimpanFlashcardBody = z.object({
  aktivitas: z.literal("flashcard"),
  sumber: SumberKonten.default("manual"),
  kartu: z.array(KartuInput).min(1).max(50),
});

// ---------- Quiz ----------

export const SoalInput = z
  .object({
    pertanyaan: z.string().trim().min(1).max(500),
    pilihan: z.array(z.string().trim().min(1).max(200)).min(2).max(4),
    jawabanBenar: z.number().int().min(0).max(3), // indeks di `pilihan`
    pembahasan: z.string().max(1000).nullable().default(null),
  })
  .refine((s) => s.jawabanBenar < s.pilihan.length, {
    message: "jawabanBenar harus menunjuk salah satu pilihan",
    path: ["jawabanBenar"],
  });
export type SoalInput = z.infer<typeof SoalInput>;

export const SimpanQuizBody = z.object({
  aktivitas: z.literal("quiz"),
  sumber: SumberKonten.default("manual"), // "ai" jika berasal dari draf generate, walau sudah diedit
  soal: z.array(SoalInput).min(1).max(30),
});

/** Soal lengkap dengan kunci: untuk Host/co-host, dan untuk peserta setelah quiz ditutup. */
export const Soal = z.object({
  id: Id,
  urutan: z.number().int(),
  pertanyaan: z.string(),
  pilihan: z.array(z.string()),
  jawabanBenar: z.number().int(),
  pembahasan: z.string().nullable(),
});
export type Soal = z.infer<typeof Soal>;

/** Soal untuk peserta saat quiz masih berjalan: TANPA kunci dan pembahasan. */
export const SoalPeserta = Soal.omit({ jawabanBenar: true, pembahasan: true }).extend({
  jawabanSaya: z.number().int().nullable(), // null = belum dijawab
});
export type SoalPeserta = z.infer<typeof SoalPeserta>;

// ---------- Presentasi (Dev 1) ----------

export const BATAS_SLIDE = 30;

export const SlideInput = z.object({
  judul: z.string().trim().min(1).max(200),
  poin: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  catatanPembicara: z.string().trim().max(1000).nullable().default(null), // hanya untuk Host
});
export type SlideInput = z.output<typeof SlideInput>;

export const SimpanPresentasiBody = z.object({
  aktivitas: z.literal("presentasi"),
  sumber: SumberKonten.default("manual"),
  slide: z.array(SlideInput).min(1).max(BATAS_SLIDE),
});

export const Slide = z.object({
  id: Id,
  urutan: z.number().int(),
  judul: z.string(),
  poin: z.array(z.string()),
  catatanPembicara: z.string().nullable(), // null untuk peserta
});
export type Slide = z.output<typeof Slide>;

export const TampilanBody = z.object({ indeks: z.number().int().min(0) });
export const TampilanRespons = TampilanBody.extend({ segmenId: Id });

export function memakaiPenampil(aktivitas: string): aktivitas is "presentasi" | "bedah_soal" | "diskusi" {
  return aktivitas === "presentasi" || aktivitas === "bedah_soal" || aktivitas === "diskusi";
}

// ---------- Simpan & baca konten ----------

/** PUT /api/segmen/:segmenId/konten. `aktivitas` harus sama dengan aktivitas segmen. */
export const SimpanKontenBody = z.discriminatedUnion("aktivitas", [
  SimpanFlashcardBody,
  SimpanQuizBody,
  SimpanPresentasiBody,
  SimpanBedahSoalBody,
  SimpanDiskusiBody,
]);
export type SimpanKontenBody = z.infer<typeof SimpanKontenBody>;

// ---------- Generate dengan AI (P1) ----------

const TopikAi = z.string().trim().min(3).max(200);

/** POST /api/segmen/:segmenId/konten/generate. `aktivitas` harus sama dengan aktivitas segmen. */
export const GenerateKontenBody = z.discriminatedUnion("aktivitas", [
  z.object({ aktivitas: z.literal("flashcard"), topik: TopikAi, jumlah: z.number().int().min(3).max(20).default(8) }),
  z.object({ aktivitas: z.literal("quiz"), topik: TopikAi, jumlah: z.number().int().min(3).max(15).default(5) }),
  // Presentasi memakai topik Meja tersimpan. Topik dari klien lama tetap diterima.
  z.object({ aktivitas: z.literal("presentasi"), topik: TopikAi.optional(), jumlahSlide: z.number().int().min(1).max(10).default(4) }),
  z.object({
    aktivitas: z.literal("bedah_soal"),
    cara: z.discriminatedUnion("mode", [
      z.object({ mode: z.literal("jawab"), soal: z.array(z.string().trim().min(1).max(1000)).min(1).max(10) }), // Host menulis soal, AI menjawab
      z.object({ mode: z.literal("topik"), topik: TopikAi, jumlah: z.number().int().min(1).max(10).default(3) }), // AI menulis soal + jawaban
    ]),
  }),
  z.object({ aktivitas: z.literal("diskusi"), topik: TopikAi, jumlah: z.number().int().min(3).max(10).default(5) }),
]);
export type GenerateKontenBody = z.infer<typeof GenerateKontenBody>;

/** Hasil AI selalu DRAF (belum disimpan), sudah lolos SimpanKontenBody dengan sumber "ai". */
export const GenerateKontenRespons = z.object({ draf: SimpanKontenBody });

/** Bagian khusus tiap aktivitas di KontenSegmen. */
export const IsiKonten = z.discriminatedUnion("aktivitas", [
  z.object({ aktivitas: z.literal("flashcard"), kartu: z.array(Kartu) }),
  z.object({ aktivitas: z.literal("quiz"), soal: z.array(z.union([Soal, SoalPeserta])) }),
  z.object({ aktivitas: z.literal("presentasi"), slide: z.array(Slide) }),
  KontenBedahSoal,
  KontenDiskusi,
]);
export type IsiKonten = z.infer<typeof IsiKonten>;

/** GET/PUT /api/segmen/:segmenId/konten → bagian bersama + bagian khusus aktivitas. */
export const KontenSegmen = z.intersection(
  z.object({
    segmenId: Id,
    topik: z.string().nullable(),
    sumber: SumberKonten.nullable(), // null = belum ada konten
    terkunci: z.boolean(),
    indeksTampil: z.number().int(),
  }),
  IsiKonten,
);
export type KontenSegmen = z.infer<typeof KontenSegmen>;

// ---------- Quiz saat berjalan (Hari 4) ----------

/** POST /api/segmen/:segmenId/quiz/jawab — sekali per soal. Respons sengaja tidak memberi tahu benar/salah. */
export const JawabBody = z.object({
  soalId: Id,
  pilihan: z.number().int().min(0).max(3),
});
export const JawabRespons = z.object({
  terjawab: z.number().int(),
  total: z.number().int(),
});

/** GET /api/segmen/:segmenId/quiz/hasil — setelah segmen selesai/dilewati. */
export const HasilQuiz = z.object({
  segmenId: Id,
  totalSoal: z.number().int(),
  ditutupAt: Timestamp.nullable(),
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

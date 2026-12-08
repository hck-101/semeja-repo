import type { SoalInput, Soal } from "@/contracts/challenge";
import type { SumberKonten } from "@/contracts/enums";
import type { z } from "zod";
import { alasanKontenTerkunci } from "./jadwal-meja";
import type { MejaContoh } from "./meja-contoh";

export type QuizContoh = {
  soal: Soal[];
  jawabanSaya: Record<string, number>;
  jawabanDemo: Record<string, number>;
  sumber?: z.infer<typeof SumberKonten>;
};

export const drafQuizContoh: SoalInput[] = [
  { pertanyaan: "Apa tujuan pertanyaan lanjutan saat berdiskusi?", pilihan: ["Memperjelas jawaban", "Mengganti topik", "Mengakhiri diskusi"], jawabanBenar: 0, pembahasan: "Pertanyaan lanjutan membantu kita memahami detail dari jawaban awal." },
  { pertanyaan: "Apa yang sebaiknya dilakukan setelah mendengar penjelasan teman?", pilihan: ["Langsung menyela", "Merangkum dengan kata-kata sendiri", "Mengulang kalimat tanpa konteks"], jawabanBenar: 1, pembahasan: "Merangkum membantu memastikan kita memahami inti penjelasan." },
];

export function skorQuiz(quiz: QuizContoh, demo: boolean) {
  const jawaban = demo ? quiz.jawabanDemo : quiz.jawabanSaya;
  return quiz.soal.filter((item) => jawaban[item.id] === item.jawabanBenar).length;
}

export function simpanQuizContoh(meja: MejaContoh, segmenId: string, soal: Soal[], sumber: QuizContoh["sumber"], waktu: number): MejaContoh {
  const { detail } = meja;
  const segmen = detail.segmen.find((item) => item.id === segmenId);
  if ((!detail.saya.isHost && !detail.saya.isCohost) || segmen?.aktivitas !== "quiz" || alasanKontenTerkunci(detail, segmen.status, waktu)) return meja;
  return {
    ...meja,
    quiz: { ...meja.quiz, [segmenId]: { soal, sumber, jawabanDemo: {}, jawabanSaya: {} } },
    detail: {
      ...detail,
      segmen: detail.segmen.map((item) => item.id === segmenId ? { ...item, jumlahKonten: soal.length } : item),
    },
  };
}

export function jawabQuizContoh(meja: MejaContoh, segmenId: string, soalId: string, pilihan: number, demo: boolean): MejaContoh {
  const segmen = meja.detail.segmen.find((item) => item.id === segmenId);
  const peserta = demo ? meja.pesertaDemo : meja.detail.saya;
  const quiz = meja.quiz?.[segmenId];
  const soal = quiz?.soal.find((item) => item.id === soalId);
  if (segmen?.status !== "berjalan" || !peserta?.checkinAt || peserta.pulangAt || !quiz || !soal || !soal.pilihan[pilihan]) return meja;

  const jawaban = demo ? "jawabanDemo" : "jawabanSaya";
  if (quiz[jawaban][soalId] !== undefined) return meja;
  return { ...meja, quiz: { ...meja.quiz, [segmenId]: { ...quiz, [jawaban]: { ...quiz[jawaban], [soalId]: pilihan } } } };
}

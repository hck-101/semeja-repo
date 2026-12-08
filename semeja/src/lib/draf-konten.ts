import "server-only";
import { z } from "zod";
import { SimpanKontenBody, type GenerateKontenBody } from "@/contracts/challenge";
import { mintaTerstruktur } from "@/lib/ai";

// Prompt generate konten Challenge (ADR-0015). Hasilnya selalu draf yang bisa diedit Host sebelum disimpan.
// Dev 1 (Presentasi) dan Dev 4 (Bedah soal, Diskusi) boleh merapikan prompt aktivitasnya di sini.

const ATURAN = `Gunakan bahasa yang sama dengan topik (topik berbahasa Inggris → isi berbahasa Inggris).
Isi harus benar secara fakta, ringkas, dan cocok untuk belajar bersama. Jawab HANYA dengan JSON sesuai format.`;

function prompt(body: GenerateKontenBody): string {
  switch (body.aktivitas) {
    case "flashcard":
      return `Buat ${body.jumlah} flashcard tentang "${body.topik}".
Format: {"kartu":[{"depan":"istilah atau pertanyaan singkat (maks 300 karakter)","belakang":"jawaban atau penjelasan singkat (maks 500 karakter)"}]}`;
    case "quiz":
      return `Buat ${body.jumlah} soal pilihan ganda tentang "${body.topik}".
Format: {"soal":[{"pertanyaan":"...","pilihan":["...","...","...","..."],"jawabanBenar":0,"pembahasan":"alasan singkat jawaban benar"}]}
Setiap soal punya 2–4 pilihan. jawabanBenar = indeks pilihan yang benar, mulai dari 0. Sebar posisi jawaban benar.`;
    case "presentasi":
      return `Buat ${body.jumlahSlide} slide presentasi singkat tentang "${body.topik}".
Format: {"slide":[{"judul":"...","poin":["..."],"catatanPembicara":"saran yang diucapkan penyaji, atau null"}]}
Setiap slide punya 1–6 poin pendek.`;
    case "bedah_soal":
      if (body.cara.mode === "jawab") {
        return `Tulis jawaban dan pembahasan langkah demi langkah untuk setiap soal berikut, urutan tetap sama:
${body.cara.soal.map((s, i) => `${i + 1}. ${s}`).join("\n")}
Format: {"item":[{"soal":"salin soal persis","jawaban":"..."}]}`;
      }
      return `Buat ${body.cara.jumlah} soal latihan beserta jawaban dan pembahasan langkah demi langkah tentang "${body.cara.topik}".
Format: {"item":[{"soal":"...","jawaban":"..."}]}`;
    case "diskusi":
      // Tanpa kalimat bahasa ini, Gemini sering menulis pemantik berbahasa Inggris walau topiknya berbahasa Indonesia.
      return `Buat ${body.jumlah} pertanyaan pemantik diskusi terbuka (tidak bisa dijawab ya/tidak) tentang "${body.topik}".
Tulis setiap pemantik dalam bahasa Indonesia yang santai dan mudah dipahami pelajar. Pakai bahasa Inggris hanya jika topiknya ditulis seluruhnya dalam bahasa Inggris.
Format: {"pemantik":[{"teks":"..."}]}`;
  }
}

/** Minta draf ke AI, lalu pastikan lolos skema simpan yang sama dengan input manual. */
export async function buatDrafKonten(body: GenerateKontenBody): Promise<SimpanKontenBody> {
  // AI hanya mengisi bagian isi; aktivitas dan sumber ditambahkan di sini.
  const skema = z.preprocess(
    (json) => ({ ...(typeof json === "object" ? json : {}), aktivitas: body.aktivitas, sumber: "ai" }),
    SimpanKontenBody,
  );
  return mintaTerstruktur(`${prompt(body)}\n\n${ATURAN}`, skema);
}

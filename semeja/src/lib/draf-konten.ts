import "server-only";
import { z } from "zod";
import { SimpanKontenBody, type GenerateKontenBody } from "@/contracts/challenge";
import { mintaTerstruktur } from "@/lib/ai";

// Prompt generate konten Challenge (ADR-0015). Hasilnya selalu draf yang bisa diedit Host sebelum disimpan.
// Dev 1 (Presentasi) dan Dev 4 (Bedah soal, Diskusi) boleh merapikan prompt aktivitasnya di sini.

const ATURAN = "Isi harus benar secara fakta, ringkas, dan cocok untuk belajar bersama. Jawab HANYA dengan JSON sesuai format.";
const BAHASA_INDONESIA = "Tulis semua istilah penjelas, pertanyaan, pilihan jawaban, jawaban, dan pembahasan dalam bahasa Indonesia meskipun judulnya berbahasa asing. Nama diri, istilah ilmiah, dan kutipan dari soal Host boleh tetap dalam bentuk aslinya.";
const BAHASA_TOPIK = "Gunakan bahasa yang sama dengan topik (topik berbahasa Inggris → isi berbahasa Inggris).";

type KonteksTopik = { topikMeja: string; topikSegmen: string | null };

function batasTopik({ topikMeja, topikSegmen }: KonteksTopik) {
  return `Topik utama Meja: ${JSON.stringify(topikMeja)}
Fokus segmen: ${JSON.stringify(topikSegmen?.trim() || topikMeja)}
Topik utama menentukan batas materi. Gunakan fokus segmen untuk mempersempit materi selama masih berada di dalam topik utama. Bila judul segmen hanya menyebut kegiatan atau tidak cocok dengan topik utama, ambil materi langsung dari topik utama.
Periksa setiap butir: pertanyaan, semua pilihan, jawaban, dan pembahasannya harus terkait langsung dengan materi ini. Ganti butir yang tidak terkait sebelum mengembalikan JSON.`;
}

function prompt(body: GenerateKontenBody, konteks: KonteksTopik): string {
  switch (body.aktivitas) {
    case "flashcard":
      return `Buat ${body.jumlah} kartu belajar.
${batasTopik(konteks)}
Format: {"kartu":[{"depan":"istilah atau pertanyaan singkat (maks 300 karakter)","belakang":"jawaban atau penjelasan singkat (maks 500 karakter)"}]}`;
    case "quiz":
      return `Buat ${body.jumlah} soal pilihan ganda.
${batasTopik(konteks)}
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
      return `Buat ${body.cara.jumlah} soal latihan beserta jawaban dan pembahasan langkah demi langkah.
${batasTopik(konteks)}
Format: {"item":[{"soal":"...","jawaban":"..."}]}`;
    case "diskusi":
      // Tanpa kalimat bahasa ini, Gemini sering menulis pemantik berbahasa Inggris walau topiknya berbahasa Indonesia.
      return `Buat ${body.jumlah} pertanyaan pemantik diskusi terbuka (tidak bisa dijawab ya/tidak) tentang "${body.topik}".
Tulis setiap pemantik dalam bahasa Indonesia yang santai dan mudah dipahami pelajar. Pakai bahasa Inggris hanya jika topiknya ditulis seluruhnya dalam bahasa Inggris.
Format: {"pemantik":[{"teks":"..."}]}`;
  }
}

/** Minta draf ke AI, lalu pastikan lolos skema simpan yang sama dengan input manual. */
export async function buatDrafKonten(body: GenerateKontenBody, konteks: KonteksTopik): Promise<SimpanKontenBody> {
  // AI hanya mengisi bagian isi; aktivitas dan sumber ditambahkan di sini.
  const skema = z.preprocess(
    (json) => ({ ...(typeof json === "object" ? json : {}), aktivitas: body.aktivitas, sumber: "ai" }),
    SimpanKontenBody,
  );
  const bahasa = body.aktivitas === "presentasi" || body.aktivitas === "diskusi" ? BAHASA_TOPIK : BAHASA_INDONESIA;
  return mintaTerstruktur(`${prompt(body, konteks)}\n\n${bahasa}\n${ATURAN}`, skema);
}

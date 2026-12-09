import "server-only";
import { z } from "zod";
import { SimpanKontenBody, type GenerateKontenBody } from "@/contracts/challenge";
import { mintaTerstruktur } from "@/lib/ai";

// Prompt generate konten Challenge (ADR-0015). Hasilnya selalu draf yang bisa diedit Host sebelum disimpan.
// Dev 1 (Presentasi) dan Dev 4 (Bedah soal, Diskusi) boleh merapikan prompt aktivitasnya di sini.

const ATURAN = "Isi harus benar secara fakta, ringkas, dan cocok untuk belajar bersama. Jawab HANYA dengan JSON sesuai format.";
const BAHASA_INDONESIA = "Tulis semua istilah penjelas, pertanyaan, pilihan jawaban, jawaban, dan pembahasan dalam bahasa Indonesia meskipun judulnya berbahasa asing. Nama diri, istilah ilmiah, dan kutipan dari soal Host boleh tetap dalam bentuk aslinya.";
const BAHASA_TOPIK = "Gunakan bahasa yang sama dengan topik (topik berbahasa Inggris → isi berbahasa Inggris).";
const BAHASA_PRESENTASI = `Select the output language from the full text of "Topik Meja". Use the language of "Mata pelajaran Meja" when the topic is ambiguous, such as a short acronym or a standalone technical term. Use Indonesian when both values are ambiguous.
An Indonesian topic requires Indonesian text in every slide. An English topic requires English text in every slide. Follow the same rule for any other language. Use the selected language for all titles, bullets, and speaker notes. Keep proper names, quotations, and technical terms where appropriate.
Before returning the JSON, check each slide and translate any explanatory text into the selected language. Keep the JSON keys as specified.`;

type KonteksTopik = { mapelMeja: string; topikMeja: string; topikSegmen: string | null };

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
      return `${BAHASA_PRESENTASI}

Create ${body.jumlahSlide} concise presentation slides based on these study session details.
Mata pelajaran Meja: ${JSON.stringify(konteks.mapelMeja)}
Topik Meja: ${JSON.stringify(konteks.topikMeja)}
Use the subject to establish context and cover the saved topic directly on every slide. Include 1–6 short bullets per slide. Write factually correct material suitable for a group study session.
Return only JSON with this structure: {"slide":[{"judul":"...","poin":["..."],"catatanPembicara":null}]}
The catatanPembicara value may be a short speaker note or null.`;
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
  const instruksi = prompt(body, konteks);
  if (body.aktivitas === "presentasi") return mintaTerstruktur(instruksi, skema);
  const bahasa = body.aktivitas === "diskusi" ? BAHASA_TOPIK : BAHASA_INDONESIA;
  return mintaTerstruktur(`${instruksi}\n\n${bahasa}\n${ATURAN}`, skema);
}

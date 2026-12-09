import type { BedahSoalItemInput } from "@/contracts/bedah-diskusi";
import { mintaDrafBedahSoal } from "./bedah-diskusi-api";
import type { Isian } from "./useEditorKonten";

// Sama dengan batas mode "jawab" di GenerateKontenBody. Sisanya bisa dijawab dengan menekan tombolnya lagi.
const MAKS_SOAL_DIJAWAB_AI = 10;

/**
 * Mode "jawab": AI hanya mengisi jawaban yang masih kosong. Teks soal dan jawaban yang sudah ditulis
 * Host tidak disentuh, karena AI kadang menulis ulang soal walau diminta menyalinnya persis.
 */
export async function jawabSoalKosong(
  isian: Isian<BedahSoalItemInput>[],
  segmenId: string,
  accessToken: string,
): Promise<BedahSoalItemInput[]> {
  const belumDijawab = isian.filter((baris) => baris.soal.trim() && !baris.jawaban.trim());
  if (belumDijawab.length === 0) {
    const adaSoal = isian.some((baris) => baris.soal.trim());
    throw new Error(adaSoal
      ? "Semua soal sudah memiliki jawaban. Kosongkan jawaban yang ingin diisi secara otomatis, lalu coba lagi."
      : "Tulis soal terlebih dahulu. Gemini akan mengisi jawaban untuk soal yang jawabannya masih kosong.");
  }

  const target = belumDijawab.slice(0, MAKS_SOAL_DIJAWAB_AI);
  const hasil = await mintaDrafBedahSoal(segmenId, { mode: "jawab", soal: target.map((baris) => baris.soal.trim()) }, accessToken);
  if (hasil.length !== target.length) throw new Error("Gemini tidak menjawab semua soal. Coba lagi.");

  const jawabanBaru = new Map(target.map((baris, index) => [baris.kunci, hasil[index].jawaban]));
  return isian.map(({ kunci, soal, jawaban }) => ({ soal, jawaban: jawabanBaru.get(kunci) ?? jawaban }));
}

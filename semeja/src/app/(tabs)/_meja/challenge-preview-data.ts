import { z } from "zod";
import type { KartuInput, SoalInput } from "@/contracts/challenge";
import type { SumberKonten } from "@/contracts/enums";
import { alasanKontenTerkunci, type AktivitasChallenge } from "./jadwal-meja";
import { bisaKelolaMeja } from "./jalankan-meja";
import type { MejaContoh } from "./meja-contoh";
import { simpanQuizContoh } from "./quiz-meja-data";

export const IsianSlide = z.object({
  judul: z.string().trim().min(1).max(200),
  poin: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  catatanPembicara: z.string().trim().max(1000).nullable(),
});

export const IsianBedahSoal = z.object({
  soal: z.string().trim().min(1).max(500),
  jawaban: z.string().trim().min(1).max(1000),
});

export const IsianPemantik = z.object({ teks: z.string().trim().min(1).max(500) });

export type AsalKonten = z.infer<typeof SumberKonten>;
export type KartuChallenge = z.infer<typeof KartuInput>;
export type SlideChallenge = z.infer<typeof IsianSlide>;
export type BedahSoalChallenge = z.infer<typeof IsianBedahSoal>;
export type PemantikChallenge = z.infer<typeof IsianPemantik>;

export type KontenChallengeDisimpan =
  | { aktivitas: "flashcard"; sumber: AsalKonten; kartu: KartuChallenge[] }
  | { aktivitas: "presentasi"; sumber: AsalKonten; slide: SlideChallenge[] }
  | { aktivitas: "bedah_soal"; sumber: AsalKonten; item: BedahSoalChallenge[] }
  | { aktivitas: "diskusi"; sumber: AsalKonten; pemantik: PemantikChallenge[] };

export type KontenPenampil = Exclude<KontenChallengeDisimpan, { aktivitas: "flashcard" }>;
export type TampilanChallenge = { indeks: number; jawabanDibuka: number[] };
type AksiTampilan = { tipe: "pindah"; arah: -1 | 1 } | { tipe: "buka_jawaban"; indeks: number };

export const tampilanAwal: TampilanChallenge = { indeks: 0, jawabanDibuka: [] };

export function jumlahItemPenampil(konten: KontenPenampil) {
  if (konten.aktivitas === "presentasi") return konten.slide.length;
  if (konten.aktivitas === "bedah_soal") return konten.item.length;
  return konten.pemantik.length;
}

export function ubahTampilanChallenge(meja: MejaContoh, segmenId: string, aksi: AksiTampilan): MejaContoh {
  const { detail } = meja;
  const segmen = detail.segmen.find(item => item.id === segmenId);
  const konten = meja.konten?.[segmenId];
  if (!bisaKelolaMeja(detail) || detail.jam.segmenAktifId !== segmenId || segmen?.status !== "berjalan"
    || !konten || konten.aktivitas === "flashcard" || konten.aktivitas !== segmen.aktivitas) return meja;

  const sekarang = meja.tampilanChallenge?.[segmenId] ?? tampilanAwal;
  let berikut: TampilanChallenge;
  if (aksi.tipe === "pindah") {
    const indeks = sekarang.indeks + aksi.arah;
    if (indeks < 0 || indeks >= jumlahItemPenampil(konten)) return meja;
    berikut = { ...sekarang, indeks };
  } else {
    if (konten.aktivitas !== "bedah_soal" || aksi.indeks !== sekarang.indeks
      || !konten.item[aksi.indeks] || sekarang.jawabanDibuka.includes(aksi.indeks)) return meja;
    berikut = { ...sekarang, jawabanDibuka: [...sekarang.jawabanDibuka, sekarang.indeks] };
  }

  return { ...meja, tampilanChallenge: { ...meja.tampilanChallenge, [segmenId]: berikut } };
}

type KontenUntukDisimpan =
  | KontenChallengeDisimpan
  | { aktivitas: "quiz"; sumber: AsalKonten; soal: SoalInput[] };

export const namaItemChallenge: Record<AktivitasChallenge, string> = {
  flashcard: "kartu", quiz: "soal", presentasi: "slide", bedah_soal: "soal", diskusi: "pemantik",
};

export const kartuDiskusiContoh: KartuChallenge[] = [
  { depan: "Follow-up question", belakang: "Pertanyaan lanjutan untuk memperjelas jawaban awal." },
  { depan: "Clarify", belakang: "Memperjelas maksud atau informasi yang masih ambigu." },
  { depan: "Take turns", belakang: "Bergantian memberi tanggapan dalam diskusi." },
];

export function simpanKontenChallenge(meja: MejaContoh, segmenId: string, data: KontenUntukDisimpan): MejaContoh {
  const { detail } = meja;
  const segmen = detail.segmen.find(item => item.id === segmenId);
  const waktu = Date.now();
  if (!bisaKelolaMeja(detail) || segmen?.aktivitas !== data.aktivitas || alasanKontenTerkunci(detail, segmen.status, waktu)) return meja;

  if (data.aktivitas === "quiz") {
    const soal = data.soal.map((item, index) => ({ ...item, id: crypto.randomUUID(), urutan: index + 1 }));
    return simpanQuizContoh(meja, segmenId, soal, data.sumber, waktu);
  }

  let jumlahKonten: number;
  switch (data.aktivitas) {
    case "flashcard": jumlahKonten = data.kartu.length; break;
    case "presentasi": jumlahKonten = data.slide.length; break;
    case "bedah_soal": jumlahKonten = data.item.length; break;
    case "diskusi": jumlahKonten = data.pemantik.length; break;
  }
  return {
    ...meja,
    konten: { ...meja.konten, [segmenId]: data },
    detail: {
      ...detail,
      segmen: detail.segmen.map(item => item.id === segmenId ? { ...item, jumlahKonten } : item),
    },
  };
}

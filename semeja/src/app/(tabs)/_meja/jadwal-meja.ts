import { AKTIVITAS_CHALLENGE, type AktivitasRundown } from "@/contracts/enums";
import type { MejaDetail, SegmenRencana } from "@/contracts/meja";

export type SegmenDraft = SegmenRencana & { id: string; topik?: string | null };
export type AktivitasChallenge = typeof AKTIVITAS_CHALLENGE[number];

export const MAKS_MENIT_RUNDOWN = 12 * 60;

export function butuhTopikChallenge(aktivitas: AktivitasRundown): aktivitas is AktivitasChallenge {
  return AKTIVITAS_CHALLENGE.some(item => item === aktivitas);
}

export function alasanKontenTerkunci(
  meja: Pick<MejaDetail, "status" | "mulaiRencana">,
  statusSegmen: MejaDetail["segmen"][number]["status"],
  waktu: number,
) {
  if (meja.status !== "terjadwal") return "Konten terkunci karena Meja sudah dimulai atau ditutup.";
  if (waktu >= Date.parse(meja.mulaiRencana)) return "Konten terkunci karena jadwal mulai Meja sudah tiba.";
  if (statusSegmen !== "menunggu") return "Konten terkunci karena segmen sudah dilewati.";
  return null;
}

export const labelAktivitas: Record<AktivitasRundown, string> = {
  belajar_mandiri: "Belajar mandiri",
  istirahat: "Istirahat",
  diskusi: "Diskusi",
  flashcard: "Flashcard",
  quiz: "Quiz",
  presentasi: "Presentasi",
  bedah_soal: "Bedah soal",
};

export const formatTanggalMeja = new Intl.DateTimeFormat("id-ID", {
  weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Jakarta",
});

export const formatJamMeja = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta",
});

export function jadwalFormMeja(mulaiRencana: string) {
  const mulai = new Date(mulaiRencana);
  const tanggal = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(mulai);
  return { tanggal, jam: formatJamMeja.format(mulai).replace(".", ":") };
}

export function totalMenitRundown(segmen: SegmenRencana[]) {
  return segmen.reduce((total, item) => total + item.durasiRencanaMenit, 0);
}

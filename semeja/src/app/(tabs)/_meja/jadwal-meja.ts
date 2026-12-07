import type { AktivitasRundown } from "@/contracts/enums";
import type { SegmenRencana } from "@/contracts/meja";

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

export function totalMenitRundown(segmen: SegmenRencana[]) {
  return segmen.reduce((total, item) => total + item.durasiRencanaMenit, 0);
}

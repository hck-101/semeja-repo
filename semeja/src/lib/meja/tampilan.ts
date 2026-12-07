// Teks dan warna tampilan Meja (dipakai form Buka Meja dan halaman Meja); waktu selalu ditampilkan dalam WIB
import type { AktivitasRundown, StatusMeja } from "@/contracts";

export const LABEL_AKTIVITAS: Record<AktivitasRundown, string> = {
  belajar_mandiri: "Belajar mandiri",
  istirahat: "Istirahat",
  flashcard: "Flashcard",
  quiz: "Quiz",
  presentasi: "Presentasi",
  bedah_soal: "Bedah soal",
  diskusi: "Diskusi",
};

// Class warna kotak nomor segmen di rundown (ditulis utuh supaya terbaca Tailwind)
export const WARNA_AKTIVITAS: Record<AktivitasRundown, string> = {
  belajar_mandiri: "bg-cream",
  istirahat: "bg-lavender",
  flashcard: "bg-light-teal",
  quiz: "bg-pink",
  presentasi: "bg-peach",
  bedah_soal: "bg-pale-peach",
  diskusi: "bg-teal",
};

export const PILIHAN_DURASI = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90, 105, 120, 150, 180, 210, 240];

const ZONA = "Asia/Jakarta";

// 100 -> "1 j 40 m", 45 -> "45 m"
export function formatMenit(menit: number): string {
  const j = Math.floor(menit / 60);
  const m = menit % 60;
  if (j === 0) return `${m} m`;
  return m === 0 ? `${j} j` : `${j} j ${m} m`;
}

// ISO -> "13.00" (WIB)
export function formatJam(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso)).replace(":", ".");
}

export const LABEL_STATUS: Record<StatusMeja, string> = {
  terjadwal: "Terjadwal",
  berlangsung: "Sedang berlangsung",
  istirahat: "Sedang istirahat",
  jeda: "Sedang dijeda",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

// ISO -> "Sabtu, 12 Desember" (WIB)
export function formatTanggalPanjang(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}

// ISO -> "Sab, 12 Des" (WIB)
export function formatTanggal(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { timeZone: ZONA, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
}

// Isian tanggal "2026-12-12" + jam "13:00" (WIB) -> ISO UTC; null jika belum lengkap
export function keIsoWib(tanggal: string, jam: string): string | null {
  if (!tanggal || !jam) return null;
  const waktu = new Date(`${tanggal}T${jam}:00+07:00`);
  return Number.isNaN(waktu.getTime()) ? null : waktu.toISOString();
}

// Nilai awal isian: hari ini (WIB) dan jam bulat berikutnya
export function isianAwalWaktu(sekarang: Date): { tanggal: string; jam: string } {
  const wib = new Date(sekarang.getTime() + 7 * 3_600_000 + 3_600_000);
  return { tanggal: wib.toISOString().slice(0, 10), jam: `${wib.toISOString().slice(11, 13)}:00` };
}

export function tambahMenit(iso: string, menit: number): string {
  return new Date(Date.parse(iso) + menit * 60_000).toISOString();
}

import type { LaporanUntukOwner } from "@/contracts/moderasi";

type Alasan = LaporanUntukOwner["alasan"];
type JenisTarget = LaporanUntukOwner["targetJenis"];

const labelAlasan: Record<Alasan, string> = {
  pelecehan: "Pelecehan",
  spam: "Spam",
  konten_tidak_pantas: "Konten tidak pantas",
  akun_palsu: "Akun palsu",
  keamanan: "Keamanan",
  lainnya: "Lainnya",
};

const labelAlasanMeja: Partial<Record<Alasan, string>> = {
  pelecehan: "Pelecehan selama kegiatan",
  spam: "Spam atau promosi yang mengganggu kegiatan",
  konten_tidak_pantas: "Materi atau aktivitas tidak pantas",
  keamanan: "Kegiatan atau lokasi tidak aman",
  lainnya: "Masalah kegiatan lainnya",
};

export function pilihanAlasanLaporan(target: JenisTarget) {
  return Object.entries(target === "meja" ? labelAlasanMeja : labelAlasan);
}

export function labelAlasanLaporan(target: JenisTarget, alasan: Alasan) {
  return (target === "meja" ? labelAlasanMeja[alasan] : undefined) ?? labelAlasan[alasan];
}

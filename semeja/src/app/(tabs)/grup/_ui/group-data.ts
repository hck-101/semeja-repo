import type { z } from "zod";
import type { ProfilPublik, ProfilRingkas } from "@/contracts/akun";
import type { Anggota, GrupDetail, Permintaan, RakItem } from "@/contracts/grup";
import type { LaporanUntukOwner, Pembekuan } from "@/contracts/moderasi";
import { mejaId } from "../../_meja/meja-contoh";
import { minatContoh } from "../../_study/preview-data";

export type AnggotaGrup = z.infer<typeof Anggota>;
export type PermintaanGrup = z.infer<typeof Permintaan>;
export type MateriGrup = z.infer<typeof RakItem> & {
  file?: File;
  isiContoh?: string[];
};

type Agenda = {
  mejaId?: string;
  judul: string;
  waktu: string;
  tempat: string;
};

export type GrupPreviewData = {
  detail: GrupDetail;
  kodeContoh: string;
  anggota: AnggotaGrup[];
  permintaan: PermintaanGrup[];
  rak: MateriGrup[];
  agenda: Agenda[];
  riwayat: Agenda[];
  laporan: LaporanUntukOwner[];
  pembekuan: Pembekuan[];
};

export const akunContoh: ProfilRingkas = {
  id: "20000000-0000-4000-8000-000000000010",
  nama: "Nara Putri",
  username: "nara",
};

const contohAt = "2026-12-07T04:00:00.000Z";
function idContoh(akhir: number) {
  return `30000000-0000-4000-8000-${String(akhir).padStart(12, "0")}`;
}

const rina = { id: idContoh(11), nama: "Rina Pratiwi", username: "rina" };
const budi = { id: idContoh(12), nama: "Budi Aditya", username: "budi" };
const sari = { id: idContoh(13), nama: "Sari Maharani", username: "sari" };
const dimas = { id: idContoh(14), nama: "Dimas Putra", username: "dimas" };
const hana = { id: idContoh(15), nama: "Hana Lestari", username: "hana" };

export const profilPublikContoh: z.infer<typeof ProfilPublik>[] = [
  { ...rina, bio: "Belajar speaking dan latihan presentasi bareng teman.", pendidikan: null, minat: [minatContoh[0]] },
  ...[budi, sari, dimas, hana].map(profil => ({ ...profil, bio: null, pendidikan: null, minat: [] })),
];

export function anggotaContoh(profil: ProfilRingkas, peran: AnggotaGrup["peran"] = "anggota"): AnggotaGrup {
  return { profil, peran, bolehBukaMeja: peran === "owner", joinedAt: contohAt };
}

export const keanggotaanPengunjung: GrupDetail["saya"] = {
  peran: null,
  isAnggota: false,
  bolehBukaMeja: false,
  permintaanPending: false,
  dibekukanSampai: null,
};

type InputGrup = Pick<GrupDetail, "id" | "nama" | "deskripsi" | "visibilitas">;

export function buatPreviewGrup(input: InputGrup, owner: ProfilRingkas, peran: GrupDetail["saya"]["peran"], kodeContoh: string, anggota: AnggotaGrup[]): GrupPreviewData {
  const anggotaSaya = anggota.find(item => item.profil.id === akunContoh.id);
  return {
    detail: {
      ...input,
      owner,
      fotoUrl: null,
      inviteCode: peran === "owner" ? kodeContoh : null,
      jumlahAnggota: anggota.length,
      saya: { ...keanggotaanPengunjung, peran, isAnggota: peran !== null, bolehBukaMeja: anggotaSaya?.bolehBukaMeja ?? false },
      dibuatAt: contohAt,
    },
    kodeContoh,
    anggota,
    agenda: [],
    riwayat: [],
    permintaan: [],
    rak: [],
    laporan: [],
    pembekuan: [],
  };
}

const speakingPdf: MateriGrup = {
  id: idContoh(40),
  judul: "Speaking prompts",
  jenis: "file",
  mime: "application/pdf",
  ukuranByte: 228_614,
  url: null,
  fileUrl: null,
  uploader: rina,
  dibuatAt: contohAt,
  isiContoh: [
    "Describe a place you enjoy visiting.",
    "What makes a good study partner?",
    "Ask one follow-up question.",
  ],
};

const kosakata: MateriGrup = {
  id: idContoh(41),
  judul: "Discussion vocabulary",
  jenis: "link",
  mime: null,
  ukuranByte: null,
  url: "https://learnenglish.britishcouncil.org/vocabulary",
  fileUrl: null,
  uploader: budi,
  dibuatAt: contohAt,
};

export const daftarGrupContoh: GrupPreviewData[] = [
  {
    ...buatPreviewGrup({
      id: idContoh(1), nama: "English Club Jaksel", visibilitas: "publik",
      deskripsi: "Latihan speaking, bedah kosakata, dan belajar bareng di Jakarta Selatan.",
    }, akunContoh, "owner", "ENGLISH-CONTOH", [anggotaContoh(akunContoh, "owner"), anggotaContoh(rina), anggotaContoh(budi), anggotaContoh(sari)]),
    agenda: [
      { mejaId: mejaId.speaking, judul: "Speaking practice", waktu: "Sab, 12 Des · 13.00", tempat: "KCF Kemang" },
      { mejaId: mejaId.grammar, judul: "Grammar drill", waktu: "Rab, 16 Des · 19.00", tempat: "Perpustakaan Jaksel" },
    ],
    rak: [speakingPdf, kosakata],
    laporan: [
      {
        id: idContoh(51), pelapor: sari, penanggungJawab: budi, targetJenis: "rak_item", targetId: kosakata.id,
        targetLabel: kosakata.judul, alasan: "spam", detail: "Tautan yang sama dibagikan berulang dalam sesi.",
        status: "baru", tindakan: null, dibuatAt: contohAt,
      },
      {
        id: idContoh(52), pelapor: budi, penanggungJawab: sari, targetJenis: "user", targetId: sari.id,
        targetLabel: sari.nama, alasan: "lainnya", detail: "Mohon cek konteks laporan dari sesi sebelumnya.",
        status: "baru", tindakan: null, dibuatAt: contohAt,
      },
    ],
  },
  {
    ...buatPreviewGrup({
      id: idContoh(2), nama: "Kelas Fokus Sabtu", visibilitas: "privat",
      deskripsi: "Sesi fokus akhir pekan untuk menyelesaikan target belajar mingguan.",
    }, akunContoh, "owner", "FOKUS-CONTOH", [anggotaContoh(akunContoh, "owner"), anggotaContoh(rina)]),
    permintaan: [
      { id: idContoh(31), profil: dimas, pesan: "Halo! Aku ingin ikut sesi fokus akhir pekan.", status: "pending", dibuatAt: contohAt },
      { id: idContoh(32), profil: hana, pesan: "Aku sedang persiapan ujian dan ingin belajar bareng.", status: "pending", dibuatAt: contohAt },
    ],
  },
  {
    ...buatPreviewGrup({
      id: idContoh(3), nama: "Ruang Desain UI", visibilitas: "privat",
      deskripsi: "Berbagi feedback desain dan latihan membuat prototipe.",
    }, rina, "anggota", "DESAIN-CONTOH", [anggotaContoh(rina, "owner"), { ...anggotaContoh(akunContoh), bolehBukaMeja: true }, anggotaContoh(sari)]),
    agenda: [{ mejaId: mejaId.desain, judul: "Bedah prototipe", waktu: "Jum, 11 Des · 18.30", tempat: "Ruang kerja Blok M" }],
    rak: [{
      ...speakingPdf, id: idContoh(42), judul: "Daftar periksa desain responsif",
      isiContoh: ["Periksa lebar konten pada ponsel dan komputer.", "Uji navigasi dengan sentuhan dan keyboard.", "Cek teks saat diperbesar."],
    }],
    pembekuan: [{
      id: idContoh(61), profil: akunContoh, dibuatAt: "2026-12-08T03:00:00.000Z",
      sampai: "2026-12-11T03:00:00.000Z", laporanId: null,
    }],
  },
  {
    ...buatPreviewGrup({
      id: idContoh(4), nama: "Web Starter Club", visibilitas: "publik",
      deskripsi: "Belajar dasar HTML, CSS, dan JavaScript lewat praktik bareng.",
    }, budi, null, "WEB-INDAH", [anggotaContoh(budi, "owner"), anggotaContoh(hana)]),
    agenda: [{ mejaId: mejaId.grid, judul: "Latihan CSS Grid", waktu: "Min, 13 Des · 10.00", tempat: "Perpustakaan Jaksel" }],
  },
  {
    ...buatPreviewGrup({
      id: idContoh(6), nama: "Teman Matematika", visibilitas: "publik",
      deskripsi: "Belajar matematika dan latihan soal bersama.",
    }, budi, null, "MAT-CONTOH", [anggotaContoh(budi, "owner"), anggotaContoh(sari)]),
    agenda: [{ mejaId: mejaId.kalkulus, judul: "Kalkulus", waktu: "Sab, 12 Des · 13.00", tempat: "Kopi Tuku Cipete" }],
  },
  {
    ...buatPreviewGrup({
      id: idContoh(5), nama: "Belajar UTBK Bareng", visibilitas: "privat",
      deskripsi: "Latihan soal dan diskusi persiapan UTBK di area Blok M.",
    }, sari, null, "UTBK-CONTOH", [anggotaContoh(sari, "owner"), anggotaContoh(dimas)]),
    agenda: [{ judul: "Bedah soal PU", waktu: "Min, 13 Des · 14.00", tempat: "Ruang belajar Blok M" }],
  },
];

export function visibilitasLabel(visibilitas: GrupDetail["visibilitas"]) {
  return visibilitas === "publik" ? "Publik" : "Privat";
}

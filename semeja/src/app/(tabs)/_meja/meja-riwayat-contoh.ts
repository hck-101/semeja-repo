import type { ProfilRingkas } from "@/contracts/akun";
import type { MejaDetail } from "@/contracts/meja";
import { profilContoh } from "../_study/preview-data";
import { buatContoh, mejaContoh, mejaId, type MejaContoh } from "./meja-contoh";

const speaking = mejaContoh.find(({ detail }) => detail.id === mejaId.speaking)!;
const mulai = "2026-12-05T13:00:00+07:00";

const arsip = buatContoh({
  id: mejaId.vocabulary, grup: speaking.grup, host: speaking.detail.host, minat: speaking.minat,
  topik: "Vocabulary sprint", mulai, lokasi: speaking.ringkas.lokasi, gabung: 5, hadir: 5, peran: "owner",
  rundown: [
    { aktivitas: "diskusi", menit: 30, catatan: "Pemanasan dan pertanyaan lanjutan" },
    { aktivitas: "istirahat", menit: 10, catatan: "Istirahat" },
    { aktivitas: "flashcard", menit: 20, catatan: "Discussion vocabulary" },
    { aktivitas: "bedah_soal", menit: 40, catatan: "Latihan penggunaan kosakata" },
    { aktivitas: "presentasi", menit: 5, catatan: "Penutup" },
  ],
});

let akhir = Date.parse(mulai);
const segmen: MejaDetail["segmen"] = arsip.detail.segmen.map((item, index) => {
  const menitAktual = [34, 10, 18, 13][index];
  if (menitAktual === undefined) return { ...item, status: "dilewati" };

  const mulaiAt = new Date(akhir).toISOString();
  akhir += menitAktual * 60_000;
  return { ...item, status: "selesai", mulaiAt, selesaiAt: new Date(akhir).toISOString() };
});
const selesaiAt = new Date(akhir).toISOString();
const { id, nama, username } = profilContoh;
const pesertaHadir: { profil: ProfilRingkas; menit: number }[] = [
  { profil: { id, nama, username }, menit: 45 },
  { profil: speaking.detail.host, menit: 65 },
  { profil: { id: "30000000-0000-4000-8000-000000000012", nama: "Budi Aditya", username: "budi" }, menit: 65 },
  { profil: { id: "30000000-0000-4000-8000-000000000013", nama: "Sari Maharani", username: "sari" }, menit: 60 },
  { profil: { id: "30000000-0000-4000-8000-000000000014", nama: "Dimas Putra", username: "dimas" }, menit: 55 },
];
const statusSelesai = { status: "selesai", aktivitasSekarang: null } as const;
const checkinAt = new Date(Date.parse(mulai) + 20 * 60_000).toISOString();
const bersama: MejaContoh = {
  ...arsip,
  catatanHost: "Coba pakai pertanyaan lanjutan agar percakapan lebih natural.",
  rekapPeserta: pesertaHadir.map(({ profil, menit }) => ({ profil, durasiDetik: menit * 60 })),
  ringkas: { ...arsip.ringkas, ...statusSelesai },
  detail: {
    ...arsip.detail, ...statusSelesai, segmen,
    jam: {
      ...arsip.detail.jam, status: "selesai", totalIstirahatDetik: 600, selesaiAt, serverNow: selesaiAt,
      segmenAktifId: null,
    },
    saya: { ...arsip.detail.saya, sudahGabung: true, checkinAt, mejaDetikSaatCheckin: 1200 },
    peserta: pesertaHadir.map(({ profil, menit }) => ({
      profil, checkinAt: new Date(Date.parse(mulai) + (65 - menit) * 60_000).toISOString(), pulangAt: null,
    })),
  },
};

function arsipBatal(id: string, topik: string, mulai: string, selesaiAt: string, alasanBatal: string): MejaContoh {
  const contoh = buatContoh({
    id, topik, mulai, grup: speaking.grup, host: speaking.detail.host, minat: speaking.minat, lokasi: speaking.ringkas.lokasi,
    gabung: 3, peran: "owner", rundown: [{ aktivitas: "diskusi", menit: 45, catatan: "" }],
  });
  return {
    ...contoh, alasanBatal,
    ringkas: { ...contoh.ringkas, status: "dibatalkan" },
    detail: {
      ...contoh.detail, status: "dibatalkan",
      jam: { ...contoh.detail.jam, status: "dibatalkan", selesaiAt, serverNow: selesaiAt },
      saya: { ...contoh.detail.saya, sudahGabung: true },
    },
  };
}

export const mejaRiwayatContoh = [
  bersama,
  arsipBatal(mejaId.kosakata, "Kosakata santai", "2026-12-04T16:00:00+07:00", "2026-12-04T08:00:00.000Z", "Pemandu membatalkan Meja karena tempat belajar tutup."),
  arsipBatal(mejaId.latihan, "Latihan soal", "2026-12-02T13:00:00+07:00", "2026-12-02T06:30:00.000Z", "Tidak ada peserta yang mengonfirmasi kehadiran dalam 30 menit."),
];

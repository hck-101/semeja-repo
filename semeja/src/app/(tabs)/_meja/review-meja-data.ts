import type { ProfilRingkas } from "@/contracts/akun";
import { detikMeja, detikPeserta, detikSegmen } from "@/contracts/clock";
import type { ReviewMeja } from "@/contracts/meja";
import type { MejaContoh } from "./meja-contoh";
import { skorQuiz } from "./quiz-meja-data";

export const profilPesertaDemo: ProfilRingkas = {
  id: "70000000-0000-4000-8000-000000000001", nama: "Peserta simulasi", username: "peserta-demo",
};

export function buatReviewContoh(sesi: MejaContoh, profil: ProfilRingkas, sebagaiPesertaDemo: boolean): ReviewMeja | null {
  const { detail, pesertaDemo } = sesi;
  const { jam, segmen, status, saya } = detail;
  if (status !== "selesai" && status !== "dibatalkan") return null;

  const waktuAkhir = new Date(jam.selesaiAt ?? jam.serverNow);
  const selesai = status === "selesai";
  const waktuSaya = selesai && saya.checkinAt
    ? sesi.durasiSaya ?? detikPeserta(jam, saya.mejaDetikSaatCheckin ?? 0, null, waktuAkhir)
    : null;
  const waktuDemo = selesai && pesertaDemo
    ? pesertaDemo.durasi ?? detikPeserta(jam, pesertaDemo.mejaDetikSaatCheckin, null, waktuAkhir)
    : null;

  const pesertaHadir = new Map(
    (detail.peserta ?? []).filter((item) => item.checkinAt).map((item) => [item.profil.id, item.profil]),
  );
  if (waktuSaya !== null) pesertaHadir.set(profil.id, profil);
  if (waktuDemo !== null) pesertaHadir.set(profilPesertaDemo.id, profilPesertaDemo);

  const durasiPeserta = new Map(sesi.rekapPeserta?.map((item) => [item.profil.id, item.durasiDetik]));
  if (waktuSaya !== null) durasiPeserta.set(profil.id, waktuSaya);
  if (waktuDemo !== null) durasiPeserta.set(profilPesertaDemo.id, waktuDemo);

  const perSegmen: ReviewMeja["perSegmen"] = segmen
    .filter((item) => item.aktivitas !== "istirahat")
    .map((item) => ({
      aktivitas: item.aktivitas,
      catatan: item.catatan,
      rencanaDetik: item.durasiRencanaMenit * 60,
      realitaDetik: item.status === "selesai" ? detikSegmen(item, jam, waktuAkhir) : null,
      status: item.status === "selesai" ? "selesai" : "dilewati",
    }));

  const kalimat: ReviewMeja["kalimat"] = [];
  if (sesi.kalimatSaya) kalimat.push({ profil, kalimat: sesi.kalimatSaya });
  if (sesi.kalimatDemo) kalimat.push({ profil: profilPesertaDemo, kalimat: sesi.kalimatDemo });

  return {
    mejaId: detail.id,
    status,
    jumlahHadir: detail.jumlahHadir + Number(waktuDemo !== null),
    rencanaDetik: perSegmen.reduce((total, item) => total + item.rencanaDetik, 0),
    realisasiDetik: selesai ? detikMeja(jam, waktuAkhir) : 0,
    totalBersamaDetik: [...durasiPeserta.values()].reduce((total, durasi) => total + durasi, 0),
    waktuSayaDetik: sebagaiPesertaDemo ? waktuDemo : waktuSaya,
    perSegmen: selesai ? perSegmen : [],
    quiz: selesai ? segmen.flatMap((item) => {
      const quiz = sesi.quiz?.[item.id];
      if (!quiz || (item.status !== "selesai" && item.status !== "dilewati")) return [];
      const waktuPeserta = sebagaiPesertaDemo ? waktuDemo : waktuSaya;
      return [{
        segmenId: item.id, totalSoal: quiz.soal.length,
        skorSaya: waktuPeserta === null || !item.mulaiAt ? null : skorQuiz(quiz, sebagaiPesertaDemo),
      }];
    }) : [],
    pesertaHadir: [...pesertaHadir.values()],
    catatanHost: sesi.catatanHost || null,
    kalimat,
    ringkasanAi: null,
  };
}

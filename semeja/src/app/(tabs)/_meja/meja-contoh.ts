import type { z } from "zod";
import type { ProfilRingkas } from "@/contracts/akun";
import type { DaftarRespons, PetaRespons } from "@/contracts/discover";
import type { LatLng } from "@/contracts/common";
import type { AktivitasRundown, RentangWaktu } from "@/contracts/enums";
import type { GrupRingkas, KeanggotaanSaya } from "@/contracts/grup";
import type { MejaDetail, MejaRingkas, Segmen } from "@/contracts/meja";
import { kunciAreaPeta, type Tempat } from "@/contracts/tempat";
import { daerahDariAlamatLama, variasiNamaDaerah } from "@/lib/daerah-tempat.cjs";
import { kartuDiskusiContoh, type KontenChallengeDisimpan, type TampilanChallenge } from "./challenge-preview-data";
import type { QuizContoh } from "./quiz-meja-data";

export type WaktuMeja = z.infer<typeof RentangWaktu>;
export type SegmenMejaPreview = Segmen & { topik?: string | null };
export type MejaDetailPreview = Omit<MejaDetail, "segmen"> & { segmen: SegmenMejaPreview[] };

export const lokasiContoh = { lat: -6.2615, lng: 106.8106 };
const tanggalContoh = "2026-12-12";
const sekarangContoh = `${tanggalContoh}T06:10:00.000Z`;

function idContoh(kategori: number, nomor: number) {
  return `${kategori}0000000-0000-4000-8000-${String(nomor).padStart(12, "0")}`;
}

function grup(nomor: number, nama: string, jumlahAnggota: number, visibilitas: GrupRingkas["visibilitas"] = "publik"): GrupRingkas {
  return { id: idContoh(3, nomor), nama, jumlahAnggota, visibilitas, fotoUrl: null };
}

function tempat(nomor: number, nama: string, alamat: string, kecamatan: string, lokasi: Tempat["lokasi"], tipeUtama = "catering.cafe"): MejaRingkas["lokasi"] & { tingkat: "persis" } {
  return {
    tingkat: "persis",
    tempat: { id: idContoh(5, nomor), placeId: `contoh-${nomor}`, nama, alamat, kecamatan, lokasi, tipeUtama, isPublik: true },
  };
}

const english = grup(1, "English Club Jaksel", 4);
const desain = grup(3, "Ruang Desain UI", 3, "privat");
const web = grup(4, "Web Starter Club", 2);
const utbk = grup(5, "Belajar UTBK Bareng", 2, "privat");
const matematika = grup(6, "Teman Matematika", 8);

const kemang = tempat(1, "KCF Kemang", "Jl. Kemang Raya, Jakarta Selatan", "Mampang Prapatan", lokasiContoh);
const perpustakaan = tempat(2, "Perpustakaan Jaksel", "Jl. Gandaria Tengah, Jakarta Selatan", "Kebayoran Baru", { lat: -6.242, lng: 106.791 }, "education.library");
const kopi = tempat(3, "Kopi Tuku Cipete", "Jl. Cipete Raya, Jakarta Selatan", "Cilandak", { lat: -6.283, lng: 106.809 });
const ruangKerja = tempat(4, "Ruang kerja Blok M", "Jl. Melawai Raya, Jakarta Selatan", "Kebayoran Baru", { lat: -6.2485, lng: 106.8157 }, "office.coworking");
const areaBlokM = { kecamatan: "Kebayoran Baru", label: "Area Blok M", pusat: { lat: -6.244, lng: 106.805 } };

const tempatPrivat: Tempat = {
  id: idContoh(5, 5), placeId: "contoh-5", nama: "Ruang Belajar Melawai",
  alamat: "Jl. Melawai, Jakarta Selatan", kecamatan: "Kebayoran Baru",
  lokasi: { lat: -6.252, lng: 106.798 }, tipeUtama: null, isPublik: false,
};

export const pilihanTempatContoh = [kemang.tempat, perpustakaan.tempat, kopi.tempat, ruangKerja.tempat, tempatPrivat];

export const minatContoh = [
  { id: "bahasa-inggris", nama: "Bahasa Inggris" },
  { id: "matematika", nama: "Matematika" },
  { id: "pemrograman", nama: "Pemrograman" },
  { id: "desain-ui", nama: "Desain UI" },
  { id: "utbk", nama: "UTBK" },
];

const pusatAreaContoh: Record<string, LatLng> = {
  "Kebayoran Baru": areaBlokM.pusat,
  "Mampang Prapatan": { lat: -6.249, lng: 106.821 },
  Cilandak: { lat: -6.292, lng: 106.798 },
  Tebet: { lat: -6.227, lng: 106.851 },
};

export function lokasiUntukPengunjung(lokasi: MejaRingkas["lokasi"]): MejaRingkas["lokasi"] {
  if (lokasi.tingkat === "area") return lokasi;
  const { kecamatan } = lokasi.tempat;
  return {
    tingkat: "area",
    area: {
      kecamatan,
      label: kecamatan === areaBlokM.kecamatan ? areaBlokM.label : `Area ${kecamatan}`,
      pusat: pusatAreaContoh[kecamatan] ?? lokasiContoh,
    },
  };
}

export const mejaId = {
  speaking: idContoh(4, 1),
  grammar: idContoh(4, 2),
  kalkulus: idContoh(4, 3),
  grid: idContoh(4, 4),
  utbk: idContoh(4, 5),
  desain: idContoh(4, 6),
  vocabulary: idContoh(4, 7),
  kosakata: idContoh(4, 8),
  latihan: idContoh(4, 9),
};

type Jadwal = { aktivitas: AktivitasRundown; menit: number; catatan: string };
type ContohInput = {
  id: string;
  grup: GrupRingkas;
  host: MejaDetail["host"];
  minat: string;
  topik: string;
  mulai: string;
  lokasi: MejaRingkas["lokasi"];
  rundown: Jadwal[];
  gabung: number;
  peserta?: MejaDetail["peserta"];
  hadir?: number;
  peran?: KeanggotaanSaya["peran"];
  patokan?: string;
  suasana?: string;
};

export function buatContoh({ id, grup, host, minat, topik, mulai, lokasi, rundown, gabung, peserta = null, hadir = 0, peran = null, patokan, suasana }: ContohInput) {
  const mulaiRencana = new Date(mulai).toISOString();
  const aktif = hadir > 0;
  const status = aktif ? "berlangsung" : "terjadwal";
  let akhir = Date.parse(mulai);
  const segmen: Segmen[] = rundown.map(({ aktivitas, menit, catatan }, index) => {
    const waktu = new Date(akhir).toISOString();
    const berjalan = aktif && index === 0;
    akhir += menit * 60_000;
    return {
      id: `${id.slice(0, -3)}${String(Number(id.slice(-3)) * 10 + index + 100)}`,
      urutan: index + 1, aktivitas, catatan, durasiRencanaMenit: menit,
      mulaiRencana: waktu, status: berjalan ? "berjalan" : "menunggu",
      mulaiAt: berjalan ? waktu : null, selesaiAt: null, jedaDetik: 0,
      jumlahKonten: aktivitas === "flashcard" ? kartuDiskusiContoh.length : 0,
      topik: null, sumberKonten: aktivitas === "flashcard" ? "manual" : null, indeksTampil: 0,
    };
  });
  const ringkas: MejaRingkas = {
    id, grup: { id: grup.id, nama: grup.nama, visibilitas: grup.visibilitas },
    mapel: minatContoh.find(({ id }) => id === minat)?.nama ?? minat,
    topik, mulaiRencana, selesaiRencana: new Date(akhir).toISOString(),
    status, aktivitasSekarang: aktif ? segmen[0]?.aktivitas ?? null : null,
    jumlahGabung: gabung, jumlahHadir: hadir, aktifTerakhirAt: null, lokasi,
  };
  const bolehLihatDetail = lokasi.tingkat === "persis";
  const detail: MejaDetailPreview = {
    ...ringkas, host, cohost: null, patokanTeks: bolehLihatDetail ? patokan ?? null : null,
    patokanFotoUrl: null, suasana: bolehLihatDetail ? suasana ?? null : null, alasanBatal: null,
    segmen: bolehLihatDetail ? segmen : [], materi: [], peserta: bolehLihatDetail ? peserta : null,
    jam: {
      status, jamMulaiAt: aktif ? mulaiRencana : null, istirahatSejak: null,
      totalIstirahatDetik: 0, selesaiAt: null, segmenAktifId: aktif ? segmen[0]?.id ?? null : null,
      serverNow: sekarangContoh,
    },
    saya: { isHost: false, isCohost: false, sudahGabung: false, checkinAt: null, pulangAt: null, mejaDetikSaatCheckin: null, durasiDetik: null },
    keanggotaan: { isAnggota: peran !== null, peran, bolehBukaMeja: peran === "owner", permintaanPending: false, dibekukanSampai: null },
  };
  const konten: Record<string, KontenChallengeDisimpan> = {};
  for (const item of detail.segmen) {
    if (item.aktivitas === "flashcard") konten[item.id] = { aktivitas: "flashcard", sumber: "manual", kartu: kartuDiskusiContoh };
  }
  return { grup, minat, ringkas, detail, konten, hariIni: mulai.startsWith(tanggalContoh) };
}

const rina = { id: idContoh(3, 11), username: "rina", nama: "Rina Pratiwi" };
const budi = { id: idContoh(3, 12), username: "budi", nama: "Budi Aditya" };
const sari = { id: idContoh(3, 13), username: "sari", nama: "Sari Maharani" };

export const mejaContoh = [
  buatContoh({
    id: mejaId.speaking, grup: english, host: rina, minat: "bahasa-inggris", topik: "Speaking practice",
    mulai: "2026-12-12T13:00:00+07:00", lokasi: kemang, gabung: 4, peran: "owner",
    peserta: [{ profil: sari, checkinAt: null, pulangAt: null }],
    patokan: "Lantai 2, meja panjang dekat jendela. Cari buku catatan oranye.", suasana: "Santai dan terbuka untuk pemula",
    rundown: [
      { aktivitas: "flashcard", menit: 10, catatan: "Pemanasan kosakata" },
      { aktivitas: "diskusi", menit: 30, catatan: "Latihan speaking berpasangan" },
      { aktivitas: "istirahat", menit: 10, catatan: "Istirahat sebentar" },
      { aktivitas: "presentasi", menit: 10, catatan: "Berbagi dan refleksi" },
    ],
  }),
  buatContoh({
    id: mejaId.grammar, grup: english, host: rina, minat: "bahasa-inggris", topik: "Grammar drill",
    mulai: "2026-12-16T19:00:00+07:00", lokasi: perpustakaan, gabung: 3, peran: "owner",
    patokan: "Temui Rina di area baca.", rundown: [{ aktivitas: "quiz", menit: 45, catatan: "Latihan tenses" }],
  }),
  buatContoh({
    id: mejaId.kalkulus, grup: matematika, host: budi, minat: "matematika", topik: "Kalkulus",
    mulai: "2026-12-12T13:00:00+07:00", lokasi: kopi, gabung: 4, hadir: 2,
    patokan: "Area duduk di sebelah pintu masuk.", rundown: [{ aktivitas: "bedah_soal", menit: 60, catatan: "Latihan turunan dan integral" }],
  }),
  buatContoh({
    id: mejaId.grid, grup: web, host: budi, minat: "pemrograman", topik: "Latihan CSS Grid",
    mulai: "2026-12-13T10:00:00+07:00", lokasi: perpustakaan, gabung: 3,
    patokan: "Area baca di lantai 1.", rundown: [{ aktivitas: "belajar_mandiri", menit: 60, catatan: "Praktik membuat grid responsif" }],
  }),
  buatContoh({
    id: mejaId.utbk, grup: utbk, host: sari, minat: "utbk", topik: "Bedah soal PU",
    mulai: "2026-12-13T14:00:00+07:00", lokasi: { tingkat: "area", area: areaBlokM }, gabung: 3,
    rundown: [{ aktivitas: "bedah_soal", menit: 60, catatan: "" }],
  }),
  buatContoh({
    id: mejaId.desain, grup: desain, host: rina, minat: "desain-ui", topik: "Bedah prototipe",
    mulai: "2026-12-11T18:30:00+07:00", lokasi: ruangKerja, gabung: 3, peran: "anggota",
    patokan: "Ruang diskusi di lantai 2.", rundown: [{ aktivitas: "diskusi", menit: 45, catatan: "Saling meninjau prototipe" }],
  }),
];

export type MejaContoh = Omit<ReturnType<typeof buatContoh>, "konten"> & {
  konten?: Record<string, KontenChallengeDisimpan>;
  tampilanChallenge?: Record<string, TampilanChallenge>;
  terbitAt?: string;
  alasanBatal?: string;
  notifikasiBatalId?: string;
  catatanHost?: string;
  rekapPeserta?: { profil: ProfilRingkas; durasiDetik: number }[];
  kalimatSaya?: string;
  kalimatDemo?: string;
  quiz?: Record<string, QuizContoh>;
  durasiSaya?: number;
  pesertaDemo?: { checkinAt: string; mejaDetikSaatCheckin: number; pulangAt?: string; durasi?: number };
};

function jarakMeter(a: LatLng, b: LatLng) {
  const radian = Math.PI / 180;
  const selisihLat = Math.sin((b.lat - a.lat) * radian / 2);
  const selisihLng = Math.sin((b.lng - a.lng) * radian / 2);
  const h = selisihLat ** 2 + Math.cos(a.lat * radian) * Math.cos(b.lat * radian) * selisihLng ** 2;
  return Math.round(12_742_000 * Math.asin(Math.sqrt(Math.min(1, h))));
}

export const radiusSekitarMeter = 5000;

export function hasilContoh(waktu: WaktuMeja, minat: string, area: string, semuaMeja: MejaContoh[], sekitar: LatLng | null) {
  const peta: PetaRespons = { titik: [], area: [] };
  const daftar: DaftarRespons = { data: [], nextCursor: null };
  let jumlah = 0;
  const kataKunci = minat.trim().toLowerCase();
  const daerahDicari = area.trim() ? variasiNamaDaerah(area) : null;

  const calon = semuaMeja.map(contoh => {
    const { lokasi } = contoh.ringkas;
    const koordinat = lokasi.tingkat === "persis" ? lokasi.tempat.lokasi : lokasi.area.pusat;
    return { contoh, jarak: jarakMeter(sekitar ?? lokasiContoh, koordinat) };
  }).sort((a, b) => a.jarak - b.jarak);

  for (const { contoh, jarak } of calon) {
    const { ringkas, grup } = contoh;
    const { lokasi, status } = ringkas;
    const kecamatan = lokasi.tingkat === "persis" ? lokasi.tempat.kecamatan : lokasi.area.kecamatan;
    if (daerahDicari) {
      const alamatContoh = contoh.detail.lokasi.tingkat === "persis" ? contoh.detail.lokasi.tempat.alamat : "";
      const { kotaKabupaten, provinsi } = daerahDariAlamatLama(alamatContoh, kecamatan);
      if (kecamatan.toLowerCase() !== daerahDicari.kecamatan
        && !daerahDicari.kotaKabupaten.includes(kotaKabupaten?.toLowerCase() ?? "")
        && !daerahDicari.provinsi.includes(provinsi?.toLowerCase() ?? "")) continue;
    }
    if (sekitar && jarak > radiusSekitarMeter) continue;
    if (kataKunci && !ringkas.mapel.toLowerCase().includes(kataKunci) && !ringkas.topik.toLowerCase().includes(kataKunci)) continue;
    if (status === "selesai" || status === "dibatalkan") continue;
    if (waktu === "hari_ini" && !contoh.hariIni && status === "terjadwal") continue;
    if (waktu === "sekarang" && status === "terjadwal") continue;
    if (waktu === "minggu_ini" && contoh.detail.saya.isHost && status === "terjadwal") {
      const mulai = Date.parse(ringkas.mulaiRencana);
      const terbit = Date.parse(contoh.detail.jam.serverNow);
      if (mulai < terbit || mulai > terbit + 7 * 24 * 60 * 60 * 1000) continue;
    }
    jumlah += 1;

    if (lokasi.tingkat === "persis") {
      const { id: tempatId, nama, lokasi: koordinat } = lokasi.tempat;
      const titik = peta.titik.find((item) => item.tempatId === tempatId);
      if (titik) titik.meja.push(ringkas);
      else peta.titik.push({ tempatId, nama, lokasi: koordinat, meja: [ringkas] });
    } else {
      const kunci = kunciAreaPeta(lokasi.area);
      const item = peta.area.find((item) => kunciAreaPeta(item) === kunci);
      if (item) {
        item.meja.push(ringkas);
        item.jumlahMeja += 1;
      } else {
        peta.area.push({ ...lokasi.area, jumlahMeja: 1, meja: [ringkas] });
      }
    }

    const meja = { ...ringkas, jarakMeter: sekitar ? jarak : null, jarakPerkiraan: lokasi.tingkat === "area" };
    const kelompok = daftar.data.find((item) => item.grup.id === grup.id);
    if (kelompok) kelompok.meja.push(meja);
    else daftar.data.push({ grup, meja: [meja] });
  }

  return { peta, daftar, jumlah };
}

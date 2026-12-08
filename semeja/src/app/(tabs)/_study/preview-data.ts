import type { ProfilSaya, Statistik, Topik } from "@/contracts/akun";

export const minatContoh: ProfilSaya["minat"] = [
  { id: "10000000-0000-4000-8000-000000000001", nama: "English" },
  { id: "10000000-0000-4000-8000-000000000002", nama: "Matematika" },
  { id: "10000000-0000-4000-8000-000000000003", nama: "UTBK" },
  { id: "10000000-0000-4000-8000-000000000004", nama: "Desain UI" },
  { id: "10000000-0000-4000-8000-000000000005", nama: "Pemrograman" },
  { id: "10000000-0000-4000-8000-000000000006", nama: "Fisika" },
];

export const topikContoh: Topik[] = [
  { id: "20000000-0000-4000-8000-000000000001", nama: "English", warna: "#6DCCBD", urutan: 0 },
  { id: "20000000-0000-4000-8000-000000000002", nama: "Matematika", warna: "#CAB8E8", urutan: 1 },
  { id: "20000000-0000-4000-8000-000000000003", nama: "PU TPS", warna: "#FFA54D", urutan: 2 },
];

export const profilContoh: ProfilSaya = {
  id: "20000000-0000-4000-8000-000000000010",
  nama: "Nara Putri",
  username: "nara",
  tanggalLahir: "2002-06-18",
  pendidikan: "SMA / sederajat",
  bio: "Lagi belajar speaking dan persiapan kuliah.",
  minat: [minatContoh[0], minatContoh[2]],
  grup: [{ id: "20000000-0000-4000-8000-000000000011", nama: "English Club Jaksel" }],
};

export type SesiPreview = {
  topik: Topik;
  durasiDetik: number;
};

type WaktuBelajar = SesiPreview & {
  tanggal: string;
  sumber: "solo" | "meja";
};

const tanggalContoh = "2026-12-12";
const [english, matematika, puTps] = topikContoh;
const waktuContoh: WaktuBelajar[] = [
  { tanggal: "2026-12-02", topik: english, sumber: "solo", durasiDetik: 3000 },
  { tanggal: "2026-12-04", topik: matematika, sumber: "meja", durasiDetik: 6300 },
  { tanggal: "2026-12-07", topik: english, sumber: "meja", durasiDetik: 4200 },
  { tanggal: "2026-12-07", topik: english, sumber: "solo", durasiDetik: 1200 },
  { tanggal: "2026-12-08", topik: matematika, sumber: "meja", durasiDetik: 5400 },
  { tanggal: "2026-12-08", topik: matematika, sumber: "solo", durasiDetik: 2700 },
  { tanggal: "2026-12-09", topik: english, sumber: "solo", durasiDetik: 900 },
  { tanggal: "2026-12-10", topik: english, sumber: "meja", durasiDetik: 4800 },
  { tanggal: "2026-12-10", topik: puTps, sumber: "solo", durasiDetik: 1500 },
  { tanggal: "2026-12-11", topik: matematika, sumber: "solo", durasiDetik: 1800 },
  { tanggal: tanggalContoh, topik: english, sumber: "meja", durasiDetik: 7200 },
  { tanggal: tanggalContoh, topik: english, sumber: "solo", durasiDetik: 3000 },
  { tanggal: tanggalContoh, topik: matematika, sumber: "solo", durasiDetik: 1800 },
  { tanggal: tanggalContoh, topik: puTps, sumber: "solo", durasiDetik: 1200 },
];

const rentangContoh = {
  day: { mulai: tanggalContoh, akhir: tanggalContoh, jumlahHari: 1 },
  week: { mulai: "2026-12-07", akhir: "2026-12-13", jumlahHari: 7 },
  month: { mulai: "2026-12-01", akhir: "2026-12-31", jumlahHari: 31 },
};

export function statistikContoh(range: Statistik["range"], sesiBaru: SesiPreview[], topik: Topik[]): Statistik {
  const { mulai, akhir, jumlahHari } = rentangContoh[range];
  const perHari = Array.from({ length: jumlahHari }, (_, offset) => {
    const tanggal = new Date(Date.parse(mulai) + offset * 86_400_000).toISOString().slice(0, 10);
    return { tanggal, soloDetik: 0, mejaDetik: 0 };
  });
  const perTopik = new Map<string, Statistik["perTopik"][number]>();
  let soloDetik = 0;
  let mejaDetik = 0;
  const waktuBaru = sesiBaru.map(sesi => ({ ...sesi, tanggal: tanggalContoh, sumber: "solo" as const }));

  for (const row of [...waktuContoh, ...waktuBaru]) {
    const hari = perHari.find(entry => entry.tanggal === row.tanggal);
    if (!hari) continue;

    if (row.sumber === "solo") {
      hari.soloDetik += row.durasiDetik;
      soloDetik += row.durasiDetik;
    } else {
      hari.mejaDetik += row.durasiDetik;
      mejaDetik += row.durasiDetik;
    }

    const topicId = row.topik.id;
    const nama = topik.find(entry => entry.id === topicId)?.nama ?? row.topik.nama;
    const detik = (perTopik.get(topicId)?.detik ?? 0) + row.durasiDetik;
    perTopik.set(topicId, { topicId, nama, detik });
  }

  return { range, mulai, akhir, totalDetik: soloDetik + mejaDetik, soloDetik, mejaDetik, perHari, perTopik: [...perTopik.values()] };
}

export function durasiBelajar(detik: number) {
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor(detik / 60) % 60;
  if (jam > 0) return menit ? `${jam} j ${menit} m` : `${jam} j`;
  if (menit > 0) return `${menit} m`;
  return `${detik} dtk`;
}

import type { ProfilSaya, Topik } from "@/contracts/akun";

export const minatContoh: ProfilSaya["minat"] = [
  { id: "10000000-0000-4000-8000-000000000001", nama: "English" },
  { id: "10000000-0000-4000-8000-000000000002", nama: "Matematika" },
  { id: "10000000-0000-4000-8000-000000000003", nama: "UTBK" },
  { id: "10000000-0000-4000-8000-000000000004", nama: "Desain UI" },
  { id: "10000000-0000-4000-8000-000000000005", nama: "Pemrograman" },
  { id: "10000000-0000-4000-8000-000000000006", nama: "Fisika" },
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

export function durasiBelajar(detik: number) {
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor(detik / 60) % 60;
  if (jam > 0) return menit ? `${jam} jam ${menit} menit` : `${jam} jam`;
  if (menit > 0) return `${menit} menit`;
  return `${detik} detik`;
}

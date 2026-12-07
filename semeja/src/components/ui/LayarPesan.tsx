import Link from "next/link";
import { Kartu } from "./Kartu";
import { Layar } from "./Layar";
import type { MenuAktif } from "./Sidebar";

type Props = { judul: string; menu?: MenuAktif; pesan?: string; kembali?: string; labelKembali?: string };

// Halaman berisi satu pesan: saat data dimuat, atau saat halaman tidak bisa dipakai (tidak ada izin, tidak ditemukan)
export function LayarPesan({ judul, menu, pesan, kembali, labelKembali = "Kembali" }: Props) {
  return (
    <Layar menu={menu} judulHeader={judul} kembali={kembali} judul={judul}>
      <Kartu warna="gelap" className="px-4 py-4 text-sm">
        <p>{pesan ?? "Memuat…"}</p>
        {pesan && kembali && (
          <Link href={kembali} className="mt-3 inline-block font-bold text-teal hover:underline">
            {labelKembali}
          </Link>
        )}
      </Kartu>
    </Layar>
  );
}

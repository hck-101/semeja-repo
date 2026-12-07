import Link from "next/link";
import { Kartu, Layar } from "@/components/ui";

// Kerangka saat data Grup dimuat, atau pesan jika Buka Meja tidak bisa dipakai
export function LayarMemuat({ pesan, kembali }: { pesan?: string; kembali?: string }) {
  return (
    <Layar menu="grup" judulHeader="Buka Meja" kembali={kembali} judul="Buka Meja">
      <Kartu warna="gelap" className="px-4 py-4 text-sm">
        <p>{pesan ?? "Memuat data Grup…"}</p>
        {pesan && kembali && (
          <Link href={kembali} className="mt-3 inline-block font-bold text-teal hover:underline">
            Kembali ke Grup
          </Link>
        )}
      </Kartu>
    </Layar>
  );
}

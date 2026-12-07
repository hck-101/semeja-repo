import type { ReactNode } from "react";

// Judul besar halaman, misal "Buka Meja"; lebih besar di desktop
export function JudulHalaman({ judul, sub }: { judul: string; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="font-judul text-[30px] leading-tight font-bold tracking-tight lg:text-[44px]">{judul}</h1>
      {sub && <p className="mt-1.5 text-sm text-redup lg:mt-2 lg:text-base">{sub}</p>}
    </div>
  );
}

// Judul bagian + aksi di kanan, misal "Rundown" · "+ Segmen"
export function JudulBagian({ judul, aksi }: { judul: string; aksi?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-judul text-2xl font-semibold tracking-tight">{judul}</h2>
      {aksi}
    </div>
  );
}

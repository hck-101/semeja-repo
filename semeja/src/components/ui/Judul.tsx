import type { ReactNode } from "react";

// Judul besar halaman (font pixel oranye) + subjudul abu-abu, misal "Pimpin Meja"
export function JudulHalaman({ judul, sub }: { judul: string; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="font-pixel text-[28px] leading-tight text-peach">{judul}</h1>
      {sub && <p className="mt-2 text-[13px] text-redup">{sub}</p>}
    </div>
  );
}

// Judul bagian (font pixel krem) + aksi di kanan, misal "Rundown" · "+ Tambah segmen"
export function JudulBagian({ judul, aksi }: { judul: string; aksi?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-pixel text-[22px] text-white">{judul}</h2>
      {aksi}
    </div>
  );
}

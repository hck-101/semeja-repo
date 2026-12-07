import type { ReactNode } from "react";

// Judul besar halaman berfont pixel, misal "Buka Meja"; lebih besar di desktop
export function JudulHalaman({ judul, sub }: { judul: string; sub?: ReactNode }) {
  return (
    <div>
      <h1 className="font-pixel text-[32px] leading-tight font-bold lg:text-[46px]">{judul}</h1>
      {sub && <p className="mt-1.5 text-sm text-redup lg:mt-2 lg:text-base">{sub}</p>}
    </div>
  );
}

// Judul bagian berfont pixel + aksi di kanan, misal "Rundown" · "+ Segmen"
export function JudulBagian({ judul, aksi }: { judul: string; aksi?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-pixel text-2xl font-semibold">{judul}</h2>
      {aksi}
    </div>
  );
}

// Angka besar berfont pixel untuk timer, misal "12:05"
export function AngkaTimer({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <p className={`font-pixel text-[64px] leading-none font-bold tabular-nums lg:text-[80px] ${className}`}>{children}</p>;
}

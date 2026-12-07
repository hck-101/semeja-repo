import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "pixelarticons/react/ArrowLeft.js";

export type Remah = { label: string; href?: string };

// Header mobile (< 1024px): tombol kembali + judul kecil
export function HeaderMobile({ judul, kembali }: { judul: string; kembali?: string }) {
  return (
    <header className="sticky top-0 z-10 flex h-16 items-center gap-4 border-b-2 border-bingkai bg-top px-5 lg:hidden">
      {kembali && (
        <Link href={kembali} aria-label="Kembali" className="grid size-[42px] shrink-0 place-items-center border-2 border-ink bg-cream text-ink shadow-keras-kecil">
          <ArrowLeft className="size-6" />
        </Link>
      )}
      <span className="truncate text-[15px] font-bold">{judul}</span>
    </header>
  );
}

// Bar atas desktop (≥ 1024px): remah roti di kiri, aksi (lencana peran, notifikasi) di kanan
export function BarAtas({ remah = [], aksi }: { remah?: Remah[]; aksi?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 hidden h-[72px] items-center justify-between border-b border-garis bg-top px-9 lg:flex">
      <nav aria-label="Lokasi halaman" className="flex items-center gap-2 text-sm text-redup">
        {remah.map((r, i) => {
          const terakhir = i === remah.length - 1;
          return (
            <span key={r.label} className="flex items-center gap-2">
              {r.href && !terakhir ? <Link href={r.href} className="hover:text-cream">{r.label}</Link> : <span className={terakhir ? "font-bold text-cream" : ""}>{r.label}</span>}
              {!terakhir && <span aria-hidden>/</span>}
            </span>
          );
        })}
      </nav>
      <div className="flex items-center gap-3">{aksi}</div>
    </header>
  );
}

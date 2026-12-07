import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "pixelarticons/react/ChevronRight.js";

export type WarnaKartu = "paper" | "cream" | "lavender" | "teal" | "peach" | "pale-peach" | "gelap";
export type WarnaIkon = "lavender" | "teal" | "peach" | "pale-peach" | "cream";

const kelasWarna: Record<WarnaKartu, string> = {
  paper: "border-ink bg-paper text-ink",
  cream: "border-ink bg-cream text-ink",
  lavender: "border-ink bg-lavender text-ink",
  teal: "border-ink bg-teal text-ink",
  peach: "border-ink bg-peach text-ink",
  "pale-peach": "border-ink bg-pale-peach text-ink",
  gelap: "border-bingkai bg-panel text-cream",
};

const kelasIkon: Record<WarnaIkon, string> = {
  lavender: "bg-lavender",
  teal: "bg-teal",
  peach: "bg-peach",
  "pale-peach": "bg-pale-peach",
  cream: "bg-cream",
};

type PropsKartu = { warna?: WarnaKartu; className?: string; children: ReactNode };

// Kotak dasar retro: garis 2px + bayangan keras, warna latar dari palet
export function Kartu({ warna = "paper", className = "", children }: PropsKartu) {
  return <div className={`border-2 shadow-keras ${kelasWarna[warna]} ${className}`}>{children}</div>;
}

type PropsBaris = {
  ikon: ReactNode;
  warnaIkon?: WarnaIkon;
  warna?: WarnaKartu;
  judul: ReactNode;
  keterangan?: ReactNode;
  href?: string;
  onClick?: () => void;
};

// Kotak ikon + judul + keterangan, panah kanan jika bisa diklik (misal "Patokan · Tambah petunjuk")
export function KartuBaris({ ikon, warnaIkon = "lavender", warna = "paper", judul, keterangan, href, onClick }: PropsBaris) {
  const bisaKlik = Boolean(href || onClick);
  const isi = (
    <Kartu warna={warna} className="flex items-center gap-3 px-3 py-3 text-left">
      <span className={`grid size-9 shrink-0 place-items-center border-2 border-ink text-ink ${kelasIkon[warnaIkon]}`}>{ikon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">{judul}</span>
        {keterangan && <span className="mt-0.5 block text-[13px] opacity-75">{keterangan}</span>}
      </span>
      {bisaKlik && <ChevronRight className="size-5 shrink-0" />}
    </Kartu>
  );
  if (href) return <Link href={href} className="block">{isi}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className="block w-full">{isi}</button>;
  return isi;
}

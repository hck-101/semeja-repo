import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "pixelarticons/react/ChevronRight.js";

export type WarnaKartu = "white" | "pale" | "mint" | "blue" | "peach" | "blush" | "yellow" | "ungu";
export type WarnaIkon = "mint" | "blue" | "peach" | "blush" | "yellow";

const kelasWarna: Record<WarnaKartu, string> = {
  white: "bg-white text-ink",
  pale: "bg-pale text-ink",
  mint: "bg-mint text-ink",
  blue: "bg-blue text-ink",
  peach: "bg-peach text-ink",
  blush: "bg-blush text-ink",
  yellow: "bg-yellow text-ink",
  ungu: "bg-ungu text-white",
};

const kelasIkon: Record<WarnaIkon, string> = {
  mint: "bg-mint",
  blue: "bg-blue",
  peach: "bg-peach",
  blush: "bg-blush",
  yellow: "bg-yellow",
};

// Garis aksen ungu 4px di dalam bingkai: kiri (kartu daftar) atau atas (kartu bagian)
const kelasAksen = {
  tidak: "shadow-pixel",
  kiri: "shadow-[4px_4px_0_0_var(--color-bayangan),inset_4px_0_0_0_var(--color-ungu)]",
  atas: "shadow-[4px_4px_0_0_var(--color-bayangan),inset_0_4px_0_0_var(--color-ungu)]",
};

type PropsKartu = {
  warna?: WarnaKartu;
  aksen?: keyof typeof kelasAksen;
  className?: string;
  children: ReactNode;
};

// Kotak dasar: garis 2px, bayangan keras, warna latar dari palet
export function Kartu({ warna = "white", aksen = "atas", className = "", children }: PropsKartu) {
  return <div className={`border-2 border-line ${kelasWarna[warna]} ${kelasAksen[aksen]} ${className}`}>{children}</div>;
}

type PropsBaris = {
  ikon: ReactNode;
  warnaIkon?: WarnaIkon;
  judul: ReactNode;
  keterangan?: ReactNode;
  href?: string;
  onClick?: () => void;
};

// Kartu daftar: kotak ikon berwarna + judul + keterangan, panah kanan jika bisa diklik
export function KartuBaris({ ikon, warnaIkon = "blue", judul, keterangan, href, onClick }: PropsBaris) {
  const bisaKlik = Boolean(href || onClick);
  const isi = (
    <Kartu aksen="kiri" className="flex items-center gap-3 py-3 pr-3 pl-5 text-left">
      <span className={`grid size-10 shrink-0 place-items-center text-ink ${kelasIkon[warnaIkon]}`}>{ikon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{judul}</span>
        {keterangan && <span className="mt-1 block text-xs text-muted">{keterangan}</span>}
      </span>
      {bisaKlik && <ChevronRight className="size-5 shrink-0" />}
    </Kartu>
  );
  if (href) return <Link href={href} className="block">{isi}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className="block w-full">{isi}</button>;
  return isi;
}

// Kartu keterangan: ikon kecil + judul tebal + teks, misal "Waktu segmen dicatat otomatis"
export function KartuInfo({ ikon, judul, children }: { ikon: ReactNode; judul: string; children?: ReactNode }) {
  return (
    <Kartu warna="pale" className="flex gap-3 px-4 pt-5 pb-4">
      <span className="shrink-0">{ikon}</span>
      <span>
        <span className="block text-sm font-bold">{judul}</span>
        {children && <span className="mt-1 block text-xs text-muted">{children}</span>}
      </span>
    </Kartu>
  );
}

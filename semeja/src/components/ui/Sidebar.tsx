import Link from "next/link";
import type { ReactNode } from "react";
import { Article } from "pixelarticons/react/Article.js";
import { BookOpen } from "pixelarticons/react/BookOpen.js";
import { Clock } from "pixelarticons/react/Clock.js";
import { MapPin } from "pixelarticons/react/MapPin.js";
import { User } from "pixelarticons/react/User.js";

export type MenuAktif = "timer" | "peta" | "grup" | "profil" | "riwayat";

type ItemMenu = { kunci: MenuAktif; label: string; href: string; ikon: ReactNode };

const MENU_UTAMA: ItemMenu[] = [
  { kunci: "timer", label: "Timer", href: "/timer", ikon: <Clock className="size-5" /> },
  { kunci: "peta", label: "Peta", href: "/peta", ikon: <MapPin className="size-5" /> },
  { kunci: "grup", label: "Grup", href: "/grup", ikon: <User className="size-5" /> },
  { kunci: "profil", label: "Profil", href: "/profil", ikon: <User className="size-5" /> },
];

const MENU_RIWAYAT: ItemMenu = { kunci: "riwayat", label: "Riwayat Meja", href: "/riwayat", ikon: <Article className="size-5" /> };

// Satu baris menu: kotak ikon (oranye jika aktif, ungu jika tidak) + label
function BarisMenu({ item, aktif }: { item: ItemMenu; aktif: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={aktif ? "page" : undefined}
      className={`flex h-12 items-center gap-3 border px-2.5 text-[15px] font-bold text-cream ${
        aktif ? "border-garis border-l-[3px] border-l-peach bg-panel2" : "border-transparent hover:bg-panel"
      }`}
    >
      <span className={`grid size-7 place-items-center border border-ink text-ink ${aktif ? "bg-peach" : "bg-lavender"}`}>{item.ikon}</span>
      {item.label}
    </Link>
  );
}

// Navigasi kiri khusus desktop (≥ 1024px): logo, 4 menu utama, Riwayat Meja
export function Sidebar({ menu }: { menu?: MenuAktif }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[232px] shrink-0 flex-col border-r border-garis bg-top px-4 py-6 lg:flex">
      <Link href="/" className="mb-8 flex items-center gap-3 px-2">
        <span className="grid size-[42px] place-items-center border border-ink bg-peach text-ink shadow-keras-kecil">
          <BookOpen className="size-6" />
        </span>
        <span className="font-judul text-[26px] font-bold tracking-tight text-cream">semeja.</span>
      </Link>
      <nav className="flex flex-col gap-2">
        {MENU_UTAMA.map((item) => (
          <BarisMenu key={item.kunci} item={item} aktif={menu === item.kunci} />
        ))}
        <hr className="my-3 border-garis" />
        <BarisMenu item={MENU_RIWAYAT} aktif={menu === "riwayat"} />
      </nav>
    </aside>
  );
}

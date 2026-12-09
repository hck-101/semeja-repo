"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const parentTab = (pathname: string) => {
  if (pathname === "/topik") return "/";
  if (pathname.startsWith("/grup/")) return "/grup";
  if (pathname.startsWith("/profil/") || (pathname.startsWith("/meja/") && pathname.endsWith("/review"))) return "/profil";
  if (pathname.startsWith("/meja/")) return "/peta";
};

const tabs = [
  { href: "/", label: "Timer", icon: "timer" },
  { href: "/peta", label: "Peta", icon: "peta" },
  { href: "/grup", label: "Grup", icon: "grup" },
  { href: "/liga", label: "Liga", icon: "liga" },
  { href: "/profil", label: "Profil", icon: "profil" },
];

export function TabNavigation() {
  const pathname = usePathname();

  return (
    <nav className="tab-navigation" aria-label="Navigasi utama">
      {tabs.map(({ href, label, icon }) => (
        <Link
          key={href}
          href={href}
          className="tab-link"
          data-aksen={icon === "profil" ? undefined : icon}
          aria-current={pathname === href ? "page" : parentTab(pathname) === href ? "location" : undefined}
        >
          <span className="tab-icon-frame" aria-hidden="true">
            <span className={`tab-icon tab-icon-${icon}`} />
          </span>
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

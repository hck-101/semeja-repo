import Link from "next/link";
import "./discover-switch.css";

export type TampilanJelajah = "peta" | "daftar";

const PILIHAN: { tampilan: TampilanJelajah; label: string; href: string }[] = [
  { tampilan: "peta", label: "Peta", href: "/peta" },
  { tampilan: "daftar", label: "Daftar", href: "/peta?tampilan=daftar" },
];

export function DiscoverViewSwitch({ active }: { active: TampilanJelajah }) {
  return (
    <nav className="discover-switch" aria-label="Tampilan Meja">
      {PILIHAN.map(({ tampilan, label, href }) => (
        <Link
          key={tampilan}
          href={href}
          className="discover-switch__option"
          aria-current={tampilan === active ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

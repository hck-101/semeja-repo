import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./tombol-navigasi.module.css";

type Props = {
  children: ReactNode;
  arah?: "mundur" | "maju";
  className?: string;
} & (
  | { href: string; onClick?: never; disabled?: never }
  | { href?: never; onClick: () => void; disabled?: boolean }
);

export function TombolNavigasi({ href, onClick, disabled, children, arah = "mundur", className }: Props) {
  const kelas = className ? `${styles.tombol} ${className}` : styles.tombol;
  const panah = <span className={styles.panah} aria-hidden="true">{arah === "mundur" ? "←" : "→"}</span>;
  const isi = <>{arah === "mundur" && panah}<span>{children}</span>{arah === "maju" && panah}</>;

  return href !== undefined
    ? <Link href={href} className={kelas}>{isi}</Link>
    : <button type="button" className={kelas} onClick={onClick} disabled={disabled}>{isi}</button>;
}

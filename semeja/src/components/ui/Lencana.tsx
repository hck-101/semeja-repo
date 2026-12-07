import type { ReactNode } from "react";

type Warna = "lavender" | "pale-peach" | "cream" | "teal";

const kelasWarna: Record<Warna, string> = {
  lavender: "bg-lavender",
  "pale-peach": "bg-pale-peach",
  cream: "bg-cream",
  teal: "bg-teal",
};

// Label kecil, misal "Meja publik", "Host", "KCF Kemang"
export function Lencana({ warna = "lavender", children }: { warna?: Warna; children: ReactNode }) {
  return <span className={`inline-block border-2 border-ink px-2 py-1 text-xs font-bold text-ink ${kelasWarna[warna]}`}>{children}</span>;
}

import type { ReactNode } from "react";

// Label kecil huruf kapital, misal "SEGMEN 1 DARI 2", "KAMU IKUT", "MEJA TERBIT"
export function Lencana({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block border-2 border-ink bg-white px-3 py-1.5 text-xs font-semibold tracking-wide text-ink uppercase">
      {children}
    </span>
  );
}

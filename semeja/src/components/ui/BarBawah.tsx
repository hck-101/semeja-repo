import type { ReactNode } from "react";

// Bar tombol yang menempel di bawah layar, misal "Terbitkan Meja" + link "Batal"
export function BarBawah({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 flex flex-col items-center gap-3 border-t-2 border-bingkai bg-panel px-5 py-4">
      {children}
    </div>
  );
}

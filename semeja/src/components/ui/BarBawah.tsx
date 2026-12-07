import type { ReactNode } from "react";

// Bar tombol yang menempel di bawah layar, hanya di mobile (di desktop tombol pindah ke kolom kanan)
export function BarBawah({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 border-t-2 border-bingkai bg-top lg:hidden">
      <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 px-5 py-4">{children}</div>
    </div>
  );
}

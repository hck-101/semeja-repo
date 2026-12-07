import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "pixelarticons/react/ArrowLeft.js";

type Props = {
  judul: string;
  kembali?: string;
  onKembali?: () => void;
  kanan?: ReactNode;
};

const kelasTombolKembali = "grid size-10 shrink-0 place-items-center border-2 border-line bg-white text-ink";

// Header atas: tombol kembali (link atau fungsi), judul kecil, dan slot kanan (misal ikon lonceng)
export function HeaderLayar({ judul, kembali, onKembali, kanan }: Props) {
  return (
    <header className="sticky top-0 z-10 flex h-[70px] items-center gap-4 border-b-2 border-bingkai bg-panel px-5">
      {kembali ? (
        <Link href={kembali} aria-label="Kembali" className={kelasTombolKembali}>
          <ArrowLeft className="size-6" />
        </Link>
      ) : onKembali ? (
        <button type="button" onClick={onKembali} aria-label="Kembali" className={kelasTombolKembali}>
          <ArrowLeft className="size-6" />
        </button>
      ) : null}
      <span className="flex-1 truncate text-sm font-semibold text-white">{judul}</span>
      {kanan}
    </header>
  );
}

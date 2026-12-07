import type { ReactNode } from "react";
import { BarBawah } from "./BarBawah";
import { BarAtas, HeaderMobile, type Remah } from "./HeaderLayar";
import { JudulHalaman } from "./Judul";
import { Sidebar, type MenuAktif } from "./Sidebar";

type Props = {
  menu?: MenuAktif;
  judulHeader: string;
  kembali?: string | (() => void);
  remah?: Remah[];
  aksiAtas?: ReactNode;
  judul: string;
  sub?: ReactNode;
  children: ReactNode;
  samping?: ReactNode;
  aksi?: ReactNode;
};

// Kerangka halaman responsive: < 1024px satu kolom + bar tombol bawah; ≥ 1024px sidebar + dua kolom berdampingan
export function Layar({ menu, judulHeader, kembali, remah, aksiAtas, judul, sub, children, samping, aksi }: Props) {
  const adaSamping = Boolean(samping || aksi);
  return (
    <div className="lg:flex">
      <Sidebar menu={menu} />
      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <HeaderMobile judul={judulHeader} kembali={kembali} />
        <BarAtas remah={remah} aksi={aksiAtas} />

        <main className="mx-auto w-full max-w-xl flex-1 px-5 py-5 lg:max-w-[1180px] lg:px-9 lg:py-9">
          <JudulHalaman judul={judul} sub={sub} />
          <div className={`mt-5 grid gap-5 lg:mt-8 lg:items-start lg:gap-6 ${adaSamping ? "lg:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
            <div className="flex min-w-0 flex-col gap-5 lg:gap-6">{children}</div>
            {adaSamping && (
              <div className="flex flex-col gap-5 lg:gap-6">
                {samping}
                {aksi && <div className="hidden flex-col gap-4 lg:flex">{aksi}</div>}
              </div>
            )}
          </div>
        </main>

        {aksi && <BarBawah>{aksi}</BarBawah>}
      </div>
    </div>
  );
}

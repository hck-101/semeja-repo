import type { ReactNode } from "react";

type Props = {
  judul: string;
  isi?: "form" | "kartu";
  judulDiMobile?: boolean;
  aksi?: ReactNode;
  children: ReactNode;
};

// Mobile: judul bagian + isi. Desktop: kotak dengan kepala ungu dan badan krem, seperti "Informasi Meja" / "Rundown"
// isi="form": di mobile isian langsung di latar gelap; isi="kartu": selalu di dalam kotak krem
export function Panel({ judul, isi = "kartu", judulDiMobile = true, aksi, children }: Props) {
  return (
    <section className="lg:border lg:border-panel2 lg:shadow-[5px_5px_0_0_var(--color-bayangan)]">
      <div className={`mb-3 items-baseline justify-between gap-3 lg:mb-0 lg:flex lg:items-center lg:bg-kepala-panel lg:px-3.5 lg:py-2.5 ${judulDiMobile ? "flex" : "hidden"}`}>
        <h2 className="font-judul text-2xl font-semibold tracking-tight lg:font-sans lg:text-sm lg:font-bold lg:tracking-normal">{judul}</h2>
        <div className="flex items-center gap-3">
          {aksi}
          <span aria-hidden className="hidden size-2.5 bg-lavender lg:block" />
        </div>
      </div>
      <div
        className={
          isi === "kartu"
            ? "border border-ink bg-paper text-ink lg:border-0 lg:px-5 lg:py-2"
            : "flex flex-col gap-4 lg:bg-paper lg:p-5 lg:text-ink lg:[--warna-label:var(--color-ink)]"
        }
      >
        {children}
      </div>
    </section>
  );
}

import type { ReactNode } from "react";

type Props = {
  header?: ReactNode;
  bar?: ReactNode;
  children: ReactNode;
};

// Bingkai satu layar mobile (lebar maks. 390px): header di atas, isi, bar tombol di bawah
export function Layar({ header, bar, children }: Props) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[390px] flex-col sm:border-x-2 sm:border-bingkai">
      {header}
      <main className="flex flex-1 flex-col gap-5 px-5 py-6">{children}</main>
      {bar}
    </div>
  );
}

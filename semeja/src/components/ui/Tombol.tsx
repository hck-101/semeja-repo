import type { ButtonHTMLAttributes } from "react";

type Varian = "utama" | "kedua" | "ungu" | "bahaya" | "teks";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { varian?: Varian };

// Kotak retro: garis 2px, bayangan keras, bergeser saat ditekan seperti tombol fisik
const kotak =
  "inline-flex h-11 w-full items-center justify-center border-2 border-ink px-4 shadow-keras active:translate-x-0.5 active:translate-y-0.5 active:shadow-keras-kecil";

const kelasVarian: Record<Varian, string> = {
  utama: `${kotak} bg-peach text-ink`,
  kedua: `${kotak} bg-paper text-ink`,
  ungu: `${kotak} bg-lavender text-ink`,
  bahaya: `${kotak} bg-pink text-merah`,
  teks: "text-teal hover:underline",
};

// Tombol sesuai "Semeja · Komponen": oranye (utama), krem, ungu, merah muda (bahaya), link teks
export function Tombol({ varian = "utama", className = "", type = "button", ...props }: Props) {
  return (
    <button
      type={type}
      className={`text-[15px] font-bold transition-transform disabled:cursor-not-allowed disabled:opacity-50 ${kelasVarian[varian]} ${className}`}
      {...props}
    />
  );
}

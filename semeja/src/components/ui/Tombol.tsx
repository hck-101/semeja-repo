import type { ButtonHTMLAttributes } from "react";

type Varian = "utama" | "kedua" | "bahaya" | "teks";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { varian?: Varian };

const kelasVarian: Record<Varian, string> = {
  utama: "h-12 w-full border-2 border-line bg-peach text-ink shadow-pixel",
  kedua: "h-12 w-full border-2 border-line bg-white text-ink shadow-pixel",
  bahaya: "h-12 w-full border-2 border-line bg-red text-white shadow-pixel",
  teks: "text-mint hover:underline",
};

// Tombol pixel; saat ditekan bergeser 2px dan bayangannya mengecil (efek tombol fisik)
export function Tombol({ varian = "utama", className = "", type = "button", ...props }: Props) {
  const efekTekan = varian === "teks" ? "" : "active:translate-x-[2px] active:translate-y-[2px] active:shadow-pixel-kecil";
  return (
    <button
      type={type}
      className={`text-sm font-bold transition-transform disabled:cursor-not-allowed disabled:opacity-50 ${kelasVarian[varian]} ${efekTekan} ${className}`}
      {...props}
    />
  );
}

import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Pixelify_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

// Pixelify Sans untuk judul besar & angka timer (font-pixel), Space Grotesk untuk angka kecil (font-judul), Atkinson untuk teks
const pixelify = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Semeja",
  description: "Belajar sendiri. Duduk bareng.",
};

export const viewport: Viewport = {
  themeColor: "#231f35",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${pixelify.variable} ${spaceGrotesk.variable} ${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

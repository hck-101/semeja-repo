import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Space_Grotesk } from "next/font/google";
import "./globals.css";

// Space Grotesk untuk judul dan angka (class font-judul), Atkinson Hyperlegible Next untuk teks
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
    <html lang="id" className={`${spaceGrotesk.variable} ${atkinson.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}

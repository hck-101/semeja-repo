import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Pixelify_Sans } from "next/font/google";
import { SesiAkunProvider } from "./akun-session";
import "./globals.css";

const pixelify = Pixelify_Sans({
  variable: "--font-pixelify",
  subsets: ["latin"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: { default: "Semeja", template: "%s | Semeja" },
  description: "Atur waktu belajar solo dan temukan teman belajar di sekitarmu.",
};

export const viewport: Viewport = {
  themeColor: "#231e34",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${pixelify.variable} ${plexMono.variable}`}>
      <body><SesiAkunProvider>{children}</SesiAkunProvider></body>
    </html>
  );
}

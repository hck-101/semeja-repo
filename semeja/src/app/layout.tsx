import type { Metadata, Viewport } from "next";
import { Nunito_Sans } from "next/font/google";
import { SesiAkunProvider } from "./akun-session";
import "./globals.css";

const nunito = Nunito_Sans({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Semeja", template: "%s | Semeja" },
  description: "Atur waktu belajar solo dan temukan teman belajar di sekitarmu.",
};

export const viewport: Viewport = {
  themeColor: "#fbf4e4",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={nunito.variable}>
      <body><SesiAkunProvider>{children}</SesiAkunProvider></body>
    </html>
  );
}

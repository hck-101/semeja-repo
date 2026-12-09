import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Jersey_10 } from "next/font/google";
import { SKRIP_TEMA } from "@/components/tema/tema";
import { SesiAkunProvider } from "./akun-session";
import "./globals.css";

/** Font pixel untuk judul, logo, label header panel, angka besar, dan label tab (`font-pixel`). */
const pixel = Jersey_10({
  variable: "--font-pixel",
  subsets: ["latin"],
  // Jersey 10 hanya punya satu weight; jangan beri font-weight tebal agar tidak ada bold palsu.
  weight: "400",
  display: "swap",
});

/** Font teks isi untuk body, menu, tombol, input, dan teks kecil (`font-body`). 600 untuk nama item. */
const body = IBM_Plex_Mono({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Semeja", template: "%s | Semeja" },
  description: "Atur waktu belajar mandiri dan temukan teman belajar di sekitar Anda.",
};

export const viewport: Viewport = {
  // Warna bar browser mengikuti warna sidebar (--sidebar) di tiap tema sistem.
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#2C2147" },
    { media: "(prefers-color-scheme: light)", color: "#E7DDF7" },
  ],
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: script tema mengubah atribut data-theme sebelum React hidrasi.
    <html lang="id" className={`${pixel.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        {/*
          Pasang pilihan tema tersimpan sebelum konten tampil, supaya tidak ada kedipan warna.
          Sengaja <script> inline biasa (bukan next/script): inline beforeInteractive di Next ini
          diantrekan ke runtime, sehingga baru jalan setelah halaman sempat tampil.
        */}
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA }} />
        <SesiAkunProvider>{children}</SesiAkunProvider>
      </body>
    </html>
  );
}

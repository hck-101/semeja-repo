import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import logoSemeja from "@/app/icon.png";
import { NotifikasiBell } from "@/components/notifikasi/NotifikasiBell";
import { ThemeToggle } from "@/components/tema/ThemeToggle";
import { TabNavigation } from "./tab-navigation";
import { AkunGate } from "./akun-gate";
import { MejaPreviewProvider } from "./_meja/meja-preview-store";
import { NotifikasiPreviewProvider } from "./_notifikasi/notifikasi-preview";
import { GrupPreviewProvider } from "./grup/_ui/grup-preview-store";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <AkunGate>
      <GrupPreviewProvider>
        <MejaPreviewProvider>
          <NotifikasiPreviewProvider>
            <div className="app-shell">
              <a className="skip-link" href="#konten-utama">
                Lewati ke konten utama
              </a>
              <div className="app-navigation">
                <header className="app-header">
                  <Link href="/" className="brand-link" aria-label="Semeja, halaman timer">
                    <Image src={logoSemeja} className="brand-mark" alt="" width={32} height={32} unoptimized />
                    <span className="brand-name">Semeja</span>
                  </Link>
                  <NotifikasiBell />
                  {/* Tombol gelap/terang di kanan lonceng notifikasi */}
                  <ThemeToggle />
                </header>
                <TabNavigation />
              </div>
              <main id="konten-utama" className="app-main" tabIndex={-1}>
                {children}
              </main>
            </div>
          </NotifikasiPreviewProvider>
        </MejaPreviewProvider>
      </GrupPreviewProvider>
    </AkunGate>
  );
}

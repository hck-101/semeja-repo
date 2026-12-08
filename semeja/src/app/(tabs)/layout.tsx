import type { ReactNode } from "react";
import { TabNavigation } from "./tab-navigation";
import { StudyPreviewProvider } from "./_study/study-preview";
import { MejaPreviewProvider } from "./_meja/meja-preview-store";
import { NotifikasiPreviewProvider, TautanNotifikasi } from "./_notifikasi/notifikasi-preview";
import { GrupPreviewProvider } from "./grup/_ui/grup-preview-store";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <GrupPreviewProvider>
      <StudyPreviewProvider>
        <MejaPreviewProvider>
          <NotifikasiPreviewProvider>
            <div className="app-shell">
              <a className="skip-link" href="#konten-utama">
                Lewati ke konten utama
              </a>
              <div className="app-navigation">
                <header className="app-header">
                  <span className="brand-mark" aria-hidden="true">S</span>
                  <span className="brand-name">Semeja</span>
                  <TautanNotifikasi />
                </header>
                <TabNavigation />
              </div>
              <main id="konten-utama" className="app-main" tabIndex={-1}>
                {children}
              </main>
            </div>
          </NotifikasiPreviewProvider>
        </MejaPreviewProvider>
      </StudyPreviewProvider>
    </GrupPreviewProvider>
  );
}

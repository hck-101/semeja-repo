import type { ReactNode } from "react";
import { NotifikasiBell } from "@/components/notifikasi/NotifikasiBell";
import { TabNavigation } from "./tab-navigation";

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#konten-utama">
        Lewati ke konten utama
      </a>
      <div className="app-navigation">
        <header className="app-header">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span className="brand-name">Semeja</span>
          <NotifikasiBell />
        </header>
        <TabNavigation />
      </div>
      <main id="konten-utama" className="app-main" tabIndex={-1}>
        {children}
      </main>
    </div>
  );
}

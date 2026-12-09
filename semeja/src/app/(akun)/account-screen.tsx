import Image from "next/image";
import logoSemeja from "@/app/icon.png";
import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import type { ReactNode } from "react";
import styles from "./account.module.css";

type AccountScreenProps = {
  page: "masuk" | "daftar";
  children: ReactNode;
};

function AccountBrand() {
  return (
    <div className={styles.brand}>
      <Image src={logoSemeja} className="brand-mark" alt="" width={32} height={32} unoptimized />
      <span className="brand-name">Semeja</span>
    </div>
  );
}

export function AccountScreen({ page, children }: AccountScreenProps) {
  const isRegistration = page === "daftar";
  const titleId = `account-${page}-title`;

  return (
    <div className={styles.shell}>
      <header className={styles.mobileHeader}>
        {isRegistration ? (
          <TombolNavigasi href="/masuk">Kembali ke masuk</TombolNavigasi>
        ) : <AccountBrand />}
      </header>
      <main className={styles.content}>
        <div className={`${styles.intro} ${isRegistration ? styles.registrationIntro : ""}`}>
          <div className={styles.desktopBrand}><AccountBrand /></div>
          <div>
            <p className={styles.tagline}>Belajar sendiri.<br />Duduk bersama.</p>
            <p className={styles.introText}>Mulai fokus sendiri atau temukan teman belajar di Meja.</p>
          </div>
          <div className={styles.art} aria-hidden="true">
            <span className={styles.artSpark} />
            <div className={styles.computer}>
              <div className={styles.monitor}><span /></div>
              <div className={styles.monitorStand} />
            </div>
            <span className={styles.artBubble} />
          </div>
        </div>
        <section className={styles.window} aria-labelledby={titleId}>
          <h1 className={styles.title} id={titleId}>
            {isRegistration ? "Buat akun Semeja" : "Masuk ke Semeja"}
          </h1>
          {children}
        </section>
      </main>
    </div>
  );
}

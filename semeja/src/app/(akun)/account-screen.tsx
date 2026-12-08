import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./account.module.css";

type AccountScreenProps = {
  page: "masuk" | "daftar";
  children: ReactNode;
};

function AccountBrand() {
  return (
    <div className={styles.brand}>
      <span className="brand-mark" aria-hidden="true">S</span>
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
          <Link href="/masuk" className={styles.backLink}>
            <span aria-hidden="true">←</span> Kembali ke masuk
          </Link>
        ) : <AccountBrand />}
      </header>
      <main className={styles.content}>
        <div className={`${styles.intro} ${isRegistration ? styles.registrationIntro : ""}`}>
          <div className={styles.desktopBrand}><AccountBrand /></div>
          <div>
            <p className={styles.tagline}>Belajar sendiri.<br />Duduk bareng.</p>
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
          <p className={styles.previewNote}>Pratinjau UI. Gunakan data contoh.</p>
          {children}
        </section>
      </main>
    </div>
  );
}

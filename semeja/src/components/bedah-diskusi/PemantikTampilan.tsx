import type { Pemantik } from "@/contracts/bedah-diskusi";
import styles from "./bedah-diskusi.module.css";

type Props = {
  /** Pemantik yang sedang ditampilkan penampil tersinkron (indeksTampil); null jika segmen belum punya pemantik. */
  pemantik: Pemantik | null;
  posisi: number;
  total: number;
};

export function PemantikTampilan({ pemantik, posisi, total }: Props) {
  if (!pemantik || total === 0) {
    return <p className="empty-panel">Pemandu belum menyiapkan pemantik untuk segmen Diskusi ini.</p>;
  }

  return (
    <section className="retro-panel" aria-labelledby={`pemantik-${pemantik.id}`}>
      <h2 className="panel-title" id={`pemantik-${pemantik.id}`}>Diskusi</h2>
      <div className={styles.body} aria-live="polite">
        <p className={styles.nomor}>Pemantik {posisi} dari {total}</p>
        <p className={styles.utama}>{pemantik.teks}</p>
      </div>
    </section>
  );
}

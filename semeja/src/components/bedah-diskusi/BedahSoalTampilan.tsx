"use client";

import type { BedahSoalItem, BukaJawabanRespons } from "@/contracts/bedah-diskusi";
import { useBukaJawaban } from "./useBukaJawaban";
import styles from "./bedah-diskusi.module.css";

type Props = {
  segmenId: string;
  accessToken: string;
  /** Soal yang sedang ditampilkan penampil tersinkron (indeksTampil); null jika segmen belum punya soal. */
  item: BedahSoalItem | null;
  posisi: number;
  total: number;
  /** true untuk Host/co-host saat segmen berjalan. */
  bisaBukaJawaban: boolean;
  /** Pasang hasilnya ke daftar soal, misalnya dengan terapkanJawabanDibuka(). */
  onDibuka: (item: BukaJawabanRespons) => void;
};

export function BedahSoalTampilan({ segmenId, accessToken, item, posisi, total, bisaBukaJawaban, onDibuka }: Props) {
  const jawaban = useBukaJawaban({ segmenId, accessToken, onDibuka });

  if (!item || total === 0) {
    return <p className="empty-panel">Pemandu belum menyiapkan soal untuk segmen Bedah soal ini.</p>;
  }

  const membuka = jawaban.membuka(item.id);
  const pesanGagal = jawaban.pesanGagal(item.id);

  return (
    <section className="retro-panel" aria-labelledby={`bedah-soal-${item.id}`}>
      <h2 className="panel-title" id={`bedah-soal-${item.id}`}>Bedah soal</h2>
      <div className={styles.body} aria-live="polite">
        <p className={styles.nomor}>Soal {posisi} dari {total}</p>
        <p className={styles.utama}>{item.soal}</p>

        <BagianJawaban
          jawaban={item.jawaban}
          bisaBuka={bisaBukaJawaban}
          membuka={membuka}
          onBuka={() => void jawaban.buka(item.id)}
        />
        {pesanGagal && <p className={styles.error} role="alert">{pesanGagal}</p>}
      </div>
    </section>
  );
}

type BagianJawabanProps = { jawaban: string | null; bisaBuka: boolean; membuka: boolean; onBuka: () => void };

function BagianJawaban({ jawaban, bisaBuka, membuka, onBuka }: BagianJawabanProps) {
  if (jawaban !== null) {
    return (
      <div className={styles.jawaban}>
        <strong>Jawaban</strong>
        <p>{jawaban}</p>
      </div>
    );
  }

  if (!bisaBuka) return <p className={styles.tertutup}>Jawaban muncul setelah pemandu membukanya.</p>;

  return (
    <div className={styles.actions}>
      <button type="button" className={styles.primary} onClick={onBuka} disabled={membuka}>
        {membuka ? "Membuka jawaban…" : "Tampilkan jawaban"}
      </button>
    </div>
  );
}

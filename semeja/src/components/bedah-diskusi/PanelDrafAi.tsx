"use client";

import { useId } from "react";
import type { DrafAi } from "./useDrafAi";
import styles from "./bedah-diskusi.module.css";

type AksiAi = { label: string; jalankan: () => void };

type Props = {
  topik: string;
  aksi: AksiAi[];
  ai: Pick<DrafAi, "sibuk" | "error" | "adaDraf" | "buang">;
};

export function PanelDrafAi({ topik, aksi, ai }: Props) {
  const judulId = useId();

  return (
    <section className={`retro-panel ${styles.panelAi}`} aria-labelledby={judulId} aria-busy={ai.sibuk}>
      <h2 className="panel-title" id={judulId}>Draf otomatis</h2>
      <div className={styles.body}>
        <p>Topik segmen: <strong>{topik}</strong></p>
        <div className={styles.aksiAi}>
          {aksi.map(({ label, jalankan }) => (
            <button key={label} type="button" className={styles.secondary} disabled={ai.sibuk} onClick={jalankan}>
              {label}
            </button>
          ))}
          {ai.adaDraf && (
            <button type="button" className={styles.secondary} disabled={ai.sibuk} onClick={ai.buang}>
              Buang draf otomatis
            </button>
          )}
        </div>
        {ai.sibuk && <p role="status">Membuat draf… biasanya 10–30 detik.</p>}
        {ai.error && <p className={styles.error} role="alert">{ai.error}</p>}
        <p className={styles.catatanAi}>Draf otomatis belum tersimpan. Periksa dan sunting terlebih dahulu, lalu tekan Simpan.</p>
      </div>
    </section>
  );
}

"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useState } from "react";
import type { KartuChallenge } from "./challenge-preview-data";
import styles from "./rundown-meja.module.css";

export function FlashcardPreview({ daftar, topik, onBack }: { daftar: KartuChallenge[]; topik: string; onBack: () => void }) {
  const [index, setIndex] = useState(0);
  const [jawaban, setJawaban] = useState(false);
  const kartu = daftar[index];
  if (!kartu) return null;

  function pindah(arah: -1 | 1) {
    setIndex(index + arah);
    setJawaban(false);
  }

  return (
    <div className={styles.page} data-aksen="challenge">
      <TombolNavigasi onClick={onBack}>Kembali ke susunan kegiatan</TombolNavigasi>
      <h1 className="page-title">{topik}</h1>
      <p className={styles.subtitle}>Flashcard · {index + 1} dari {daftar.length} kartu</p>
      <section className={`retro-panel ${styles.flashcard}`} data-jawaban={jawaban}>
        <h2 className="panel-title">{jawaban ? "Jawaban" : "Istilah"}</h2>
        <div className={styles.body} aria-live="polite">{jawaban ? kartu.belakang : kartu.depan}</div>
      </section>
      <div className={styles.cardActions}>
        <button type="button" className={styles.primary} onClick={() => setJawaban(!jawaban)}>{jawaban ? "Lihat pertanyaan" : "Balik kartu"}</button>
        <button type="button" className={styles.secondary} disabled={index === 0} onClick={() => pindah(-1)}>Kartu sebelumnya</button>
        <button type="button" className={styles.secondary} disabled={index === daftar.length - 1} onClick={() => pindah(1)}>Kartu berikutnya</button>
      </div>
    </div>
  );
}

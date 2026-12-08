"use client";

import { useState } from "react";
import type { Kartu } from "@/contracts/challenge";
import styles from "./rundown-meja.module.css";

const kartuContoh: Kartu[] = [
  { id: "60000000-0000-4000-8000-000000000001", urutan: 1, depan: "Follow-up question", belakang: "Pertanyaan lanjutan untuk memperjelas jawaban awal." },
  { id: "60000000-0000-4000-8000-000000000002", urutan: 2, depan: "Clarify", belakang: "Memperjelas maksud atau informasi yang masih ambigu." },
  { id: "60000000-0000-4000-8000-000000000003", urutan: 3, depan: "Take turns", belakang: "Bergantian memberi tanggapan dalam diskusi." },
];

export function FlashcardPreview({ onBack }: { onBack: () => void }) {
  const [index, setIndex] = useState(0);
  const [jawaban, setJawaban] = useState(false);
  const kartu = kartuContoh[index];

  function pindah(arah: -1 | 1) {
    setIndex(index + arah);
    setJawaban(false);
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke rundown</button>
      <h1 className="page-title">Discussion vocabulary</h1>
      <p className={styles.subtitle}>Flashcard contoh · {index + 1} dari {kartuContoh.length} kartu</p>
      <section className={`retro-panel ${styles.flashcard}`} data-jawaban={jawaban}>
        <h2 className="panel-title">{jawaban ? "Jawaban" : "Istilah"}</h2>
        <div className={styles.body} aria-live="polite">{jawaban ? kartu.belakang : kartu.depan}</div>
      </section>
      <div className={styles.cardActions}>
        <button type="button" className={styles.primary} onClick={() => setJawaban(!jawaban)}>{jawaban ? "Lihat pertanyaan" : "Balik kartu"}</button>
        <button type="button" className={styles.secondary} disabled={index === 0} onClick={() => pindah(-1)}>Kartu sebelumnya</button>
        <button type="button" className={styles.secondary} disabled={index === kartuContoh.length - 1} onClick={() => pindah(1)}>Kartu berikutnya</button>
      </div>
    </div>
  );
}

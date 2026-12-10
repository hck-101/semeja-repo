"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useEffect, useRef, useState } from "react";
import { jumlahItemPenampil, namaItemChallenge, type KontenPenampil, type TampilanChallenge } from "./challenge-preview-data";
import { labelAktivitas } from "./jadwal-meja";
import styles from "./penampil-challenge.module.css";
import rundown from "./rundown-meja.module.css";

type PenampilProps = {
  konten: KontenPenampil;
  tampilan: TampilanChallenge;
  topik: string;
  host: boolean;
  bolehKendalikan?: boolean;
  pratinjau?: boolean;
  sibuk?: boolean;
  gagal?: string;
  onBack: () => void;
  onPindah: (arah: -1 | 1) => void;
  onBukaJawaban: (indeks: number) => void;
  simulasi?: { label: string; arah: "mundur" | "maju"; onClick: () => void };
};

export function PenampilChallenge({
  konten, tampilan, topik, host, bolehKendalikan = host, pratinjau = false, sibuk = false, gagal, onBack, onPindah, onBukaJawaban, simulasi,
}: PenampilProps) {
  const judul = useRef<HTMLHeadingElement>(null);
  const [indeksPratinjau, setIndeksPratinjau] = useState(tampilan.indeks);
  useEffect(() => { judul.current?.focus(); }, []);

  const { aktivitas } = konten;
  const jumlah = jumlahItemPenampil(konten);
  const indeks = Math.min(pratinjau ? indeksPratinjau : tampilan.indeks, jumlah - 1);
  if (indeks < 0) return null;
  const slide = aktivitas === "presentasi" ? konten.slide[indeks] : null;
  const bedah = aktivitas === "bedah_soal" ? konten.item[indeks] : null;
  const pemantik = aktivitas === "diskusi" ? konten.pemantik[indeks] : null;
  const dibuka = tampilan.jawabanDibuka.includes(indeks);
  const namaItem = namaItemChallenge[aktivitas];
  const labelPosisi = `${namaItem[0].toUpperCase()}${namaItem.slice(1)} ${indeks + 1} dari ${jumlah}`;

  function pindah(arah: -1 | 1) {
    if (pratinjau) setIndeksPratinjau(indeks + arah);
    else onPindah(arah);
  }

  return (
    <div className={rundown.page} data-aksen="challenge">
      <TombolNavigasi onClick={onBack}>Kembali ke susunan kegiatan</TombolNavigasi>
      <header className={rundown.header}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{labelAktivitas[aktivitas]}</h1>
        <p className={rundown.subtitle}>{topik}</p>
      </header>
      <div className={`${styles.layout}${host && slide?.catatanPembicara ? ` ${styles.denganCatatan}` : ""}`}>
        <section className="retro-panel" aria-label="Konten tantangan yang sedang ditampilkan">
          <h2 className="panel-title">{pratinjau ? "Pratinjau presentasi" : `${labelAktivitas[aktivitas]} berlangsung`}</h2>
          <div className={styles.body}>
            <div className={styles.info}>
              <strong>{labelPosisi}</strong>
              <span>{pratinjau ? "Hanya di layar ini" : bolehKendalikan ? "Mengendalikan tampilan" : host ? "Layar pemandu" : "Mengikuti pemandu"}</span>
            </div>
            <article className={styles.layar} aria-live="polite" aria-label={labelPosisi}>
              {slide && (
                <>
                  <h3>{slide.judul}</h3>
                  <ul>{slide.poin.map((poin, i) => <li key={i}>{poin}</li>)}</ul>
                </>
              )}
              {bedah && (
                <>
                  <h3>{bedah.soal}</h3>
                  {dibuka ? (
                    <div className={styles.jawaban}><strong>Jawaban</strong><p>{bedah.jawaban}</p></div>
                  ) : <p className={styles.hint}>Jawaban muncul setelah dibuka oleh pemandu atau pendamping pemandu.</p>}
                </>
              )}
              {pemantik && <h3>{pemantik.teks}</h3>}
            </article>
            {gagal && <p role="alert">{gagal}</p>}
            {bolehKendalikan && (
              <div className={styles.aksi}>
                <button type="button" className={rundown.secondary} disabled={sibuk || indeks === 0} onClick={() => pindah(-1)}>Sebelumnya</button>
                {bedah && !dibuka && <button type="button" className={rundown.secondary} disabled={sibuk} onClick={() => onBukaJawaban(indeks)}>Tampilkan jawaban</button>}
                <button type="button" className={rundown.primary} disabled={sibuk || indeks >= jumlah - 1} onClick={() => pindah(1)}>Berikutnya</button>
              </div>
            )}
          </div>
        </section>
        {host && slide?.catatanPembicara && (
          <aside className="retro-panel" aria-labelledby="judul-catatan-pembicara">
            <h2 id="judul-catatan-pembicara" className="panel-title">Catatan pembicara</h2>
            <p className={styles.catatan}>{slide.catatanPembicara}</p>
          </aside>
        )}
      </div>
      {simulasi && <TombolNavigasi onClick={simulasi.onClick} arah={simulasi.arah}>{simulasi.label}</TombolNavigasi>}
    </div>
  );
}

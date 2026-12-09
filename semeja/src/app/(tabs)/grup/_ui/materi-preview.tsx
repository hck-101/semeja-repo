"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useEffect, useRef } from "react";
import type { RakItemRingkas } from "@/contracts/grup";
import type { MateriGrup } from "./group-data";
import styles from "./group.module.css";

type Materi = RakItemRingkas & Partial<Pick<MateriGrup, "file" | "uploader" | "ukuranByte" | "isiContoh">>;

export function tipeMateri(item: Pick<RakItemRingkas, "jenis" | "mime">) {
  if (item.jenis === "link") return "Tautan";
  if (item.mime === "application/pdf") return "PDF";
  return item.mime?.startsWith("image/") ? "Gambar" : "Dokumen";
}

export function ukuranMateri(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function MateriPreview({ materi, kembali, onBack }: { materi: Materi; kembali: string; onBack: () => void }) {
  const alamat = materi.url ?? materi.fileUrl;
  const objectUrl = useRef<string | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    judul.current?.focus();
    return () => {
      if (objectUrl.current) {
        URL.revokeObjectURL(objectUrl.current);
        objectUrl.current = null;
      }
    };
  }, [materi.id, materi.file]);

  function bukaFile() {
    if (!materi.file) return;
    objectUrl.current ??= URL.createObjectURL(materi.file);
    window.open(objectUrl.current, "_blank", "noopener,noreferrer");
  }

  return (
    <section className="retro-panel" aria-labelledby="judul-baca-materi">
      <h2 className="panel-title" id="judul-baca-materi">Baca materi</h2>
      <div className={styles.panelBody}>
        <div className={styles.document}>
          <h3 ref={judul} tabIndex={-1}>{materi.judul}</h3>
          <p>{tipeMateri(materi)}{materi.ukuranByte ? ` · ${ukuranMateri(materi.ukuranByte)}` : ""}{materi.uploader && ` · @${materi.uploader.username}`}</p>
          {materi.file && <p>{materi.file.name}</p>}
        </div>
        {materi.isiContoh && (
          <ol className={styles.isiMateri}>
            {materi.isiContoh.map(poin => <li key={poin}>{poin}</li>)}
          </ol>
        )}
        {!alamat && !materi.file && !materi.isiContoh && <p>Materi tidak tersedia untuk dibuka.</p>}
        <div className={styles.actions}>
          {alamat && <a className={styles.primary} href={alamat} target="_blank" rel="noreferrer">Buka {materi.jenis === "link" ? "tautan" : "file"}</a>}
          {materi.file && <button className={styles.primary} type="button" onClick={bukaFile}>Buka berkas</button>}
          <TombolNavigasi onClick={onBack}>{kembali}</TombolNavigasi>
        </div>
      </div>
    </section>
  );
}

"use client";

import type { StatusSimpan } from "./useEditorKonten";
import styles from "./bedah-diskusi.module.css";

type TextareaProps = {
  label: string;
  value: string;
  maks: number;
  rows: number;
  onChange: (value: string) => void;
};

export function TextareaBerhitung({ label, value, maks, rows, onChange }: TextareaProps) {
  return (
    <label className={styles.field}>
      {label}
      <textarea rows={rows} required maxLength={maks} value={value} onChange={(event) => onChange(event.target.value)} />
      <span className={styles.hitungan} aria-hidden="true">{value.length} / {maks}</span>
    </label>
  );
}

type AksiProps = {
  status: StatusSimpan;
  jumlah: string;
  labelTambah: string;
  labelSimpan: string;
  pesanTersimpan: string;
  bisaTambah: boolean;
  /** Mis. selama draf AI dibuat: isian akan diganti, jadi tambah/simpan ditahan dulu. */
  nonaktif?: boolean;
  onTambah: () => void;
};

export function EditorAksi({
  status, jumlah, labelTambah, labelSimpan, pesanTersimpan, bisaTambah, nonaktif = false, onTambah,
}: AksiProps) {
  const menyimpan = status.tahap === "menyimpan";

  return (
    <>
      <div className={styles.actions}>
        <button type="button" className={styles.secondary} onClick={onTambah} disabled={!bisaTambah || menyimpan || nonaktif}>
          {labelTambah}
        </button>
        <p className={styles.jumlah}>{jumlah}</p>
        <button type="submit" className={styles.primary} disabled={menyimpan || nonaktif}>
          {menyimpan ? "Menyimpan…" : labelSimpan}
        </button>
      </div>
      {status.tahap === "tersimpan" && <p className={styles.pesan} role="status">{pesanTersimpan}</p>}
      {status.tahap === "gagal" && <p className={styles.error} role="alert">{status.pesan}</p>}
    </>
  );
}

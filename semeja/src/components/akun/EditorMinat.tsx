"use client";

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { NamaMinatProfil } from "@/contracts/akun";
import styles from "./EditorMinat.module.css";

type EditorMinatProps = {
  minat: string[];
  onUbah: (minat: string[]) => void;
  onStatusEdit: (terbuka: boolean) => void;
  sibuk: boolean;
  error?: string;
  tombolTambahRef?: Ref<HTMLButtonElement>;
};

export function EditorMinat({ minat, onUbah, onStatusEdit, sibuk, error, tombolTambahRef }: EditorMinatProps) {
  const id = useId();
  const [isian, setIsian] = useState<{ indeks: number | null; nama: string } | null>(null);
  const [errorIsian, setErrorIsian] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const terbuka = isian !== null;

  useEffect(() => {
    if (terbuka) input.current?.focus();
  }, [terbuka]);

  function buka(indeks: number | null, nama: string) {
    setIsian({ indeks, nama });
    onStatusEdit(true);
  }

  function tutup() {
    setIsian(null);
    setErrorIsian("");
    onStatusEdit(false);
  }

  function simpan() {
    if (!isian) return;
    const { indeks } = isian;
    const nama = isian.nama.trim();
    const berikutnya = indeks === null ? [...minat, nama] : minat.map((item, i) => i === indeks ? nama : item);
    const hasil = NamaMinatProfil.safeParse(berikutnya);
    if (!hasil.success) {
      setErrorIsian(hasil.error.issues[0].message);
      return;
    }
    if (minat.some((item, i) => i !== indeks && item.toLowerCase() === nama.toLowerCase())) {
      setErrorIsian("Minat ini sudah ada di daftar.");
      return;
    }
    onUbah(hasil.data);
    tutup();
  }

  return (
    <section className={styles.editor} aria-labelledby={`${id}-judul`}>
      <h3 id={`${id}-judul`}>Minat belajar</h3>
      {minat.length ? (
        <ul className={styles.rows}>
          {minat.map((nama, indeks) => (
            <li key={nama}>
              <span>{nama}</span>
              <div className={styles.actions}>
                <button type="button" aria-label={`Ubah minat ${nama}`} disabled={sibuk || terbuka} onClick={() => buka(indeks, nama)}>Ubah</button>
                <button type="button" className={styles.danger} aria-label={`Hapus minat ${nama}`} disabled={sibuk || terbuka}
                  onClick={() => onUbah(minat.filter((_, i) => i !== indeks))}>Hapus</button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className={styles.muted}>Belum ada minat belajar.</p>}
      {isian ? (
        <div className={styles.entry}>
          <label className={styles.field}>
            {isian.indeks === null ? "Minat baru" : "Nama minat"}
            <input ref={input} autoComplete="off" value={isian.nama} maxLength={40}
              aria-invalid={Boolean(errorIsian)} aria-describedby={errorIsian ? `${id}-isian-error` : undefined}
              onChange={(event) => {
                setIsian({ ...isian, nama: event.currentTarget.value });
                setErrorIsian("");
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                event.preventDefault();
                simpan();
              }} />
          </label>
          {errorIsian && <p className={styles.error} id={`${id}-isian-error`} role="alert">{errorIsian}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={simpan}>
              {isian.indeks === null ? "Tambahkan" : "Terapkan perubahan"}
            </button>
            <button type="button" aria-label="Batalkan perubahan minat" onClick={tutup}>Batal</button>
          </div>
        </div>
      ) : (
        <div className={styles.actions}>
          <button type="button" ref={tombolTambahRef} disabled={sibuk} aria-describedby={error ? `${id}-error` : undefined}
            onClick={() => buka(null, "")}>+ Tambah minat</button>
        </div>
      )}
      {error && <p className={styles.error} id={`${id}-error`} role="alert">{error}</p>}
    </section>
  );
}

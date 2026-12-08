"use client";

import { useState } from "react";

// crypto.randomUUID() hanya ada di secure context; saat dicoba di HP lewat http://<IP LAN> fungsi itu tidak tersedia.
let kunciTerakhir = 0;
const kunciBaru = () => ++kunciTerakhir;

export type Isian<T> = T & { kunci: number };

export type StatusSimpan =
  | { tahap: "diam" }
  | { tahap: "menyimpan" }
  | { tahap: "tersimpan" }
  | { tahap: "gagal"; pesan: string };

/**
 * State bersama editor Bedah soal dan Diskusi: daftar isian yang bisa ditambah/dihapus, plus status simpan.
 * Isian tidak pernah dikosongkan saat simpan gagal, jadi Host cukup menekan Simpan lagi.
 */
export function useEditorKonten<T extends object>({ awal, kosong, batas }: { awal: T[]; kosong: T; batas: number }) {
  const [isian, setIsian] = useState<Isian<T>[]>(() =>
    (awal.length > 0 ? awal : [kosong]).map((nilai) => ({ ...nilai, kunci: kunciBaru() })),
  );
  const [status, setStatus] = useState<StatusSimpan>({ tahap: "diam" });

  function ubah(kunci: number, nilai: Partial<T>) {
    setIsian((sekarang) => sekarang.map((baris) => (baris.kunci === kunci ? { ...baris, ...nilai } : baris)));
    if (status.tahap === "tersimpan") setStatus({ tahap: "diam" });
  }

  function tambah() {
    if (isian.length >= batas) return;
    setIsian((sekarang) => [...sekarang, { ...kosong, kunci: kunciBaru() }]);
  }

  function hapus(kunci: number) {
    if (isian.length <= 1) return;
    setIsian((sekarang) => sekarang.filter((baris) => baris.kunci !== kunci));
  }

  /** Untuk draf AI: seluruh isian diganti, tetap minimal satu baris supaya form tidak kosong. */
  function gantiSemua(nilai: T[]) {
    setIsian((nilai.length > 0 ? nilai : [kosong]).slice(0, batas).map((baris) => ({ ...baris, kunci: kunciBaru() })));
    setStatus({ tahap: "diam" });
  }

  /** Mengembalikan isian persis seperti sebelumnya (kunci ikut, jadi textarea tidak dipasang ulang). */
  function pulihkan(sebelumnya: Isian<T>[]) {
    setIsian(sebelumnya);
    setStatus({ tahap: "diam" });
  }

  function gagal(pesan: string) {
    setStatus({ tahap: "gagal", pesan });
  }

  async function simpan(aksi: () => Promise<void>) {
    if (status.tahap === "menyimpan") return;
    setStatus({ tahap: "menyimpan" });
    try {
      await aksi();
      setStatus({ tahap: "tersimpan" });
    } catch (error) {
      setStatus({ tahap: "gagal", pesan: error instanceof Error ? error.message : "Konten gagal disimpan. Coba lagi." });
    }
  }

  return {
    isian,
    status,
    bisaTambah: isian.length < batas,
    bisaHapus: isian.length > 1,
    ubah,
    tambah,
    hapus,
    gantiSemua,
    pulihkan,
    gagal,
    simpan,
  };
}

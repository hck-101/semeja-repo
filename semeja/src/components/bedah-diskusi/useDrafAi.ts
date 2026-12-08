"use client";

import { useState } from "react";
import type { z } from "zod";
import type { SumberKonten } from "@/contracts/enums";
import type { Isian, useEditorKonten } from "./useEditorKonten";

type Sumber = z.infer<typeof SumberKonten>;
type Editor<T extends object> = ReturnType<typeof useEditorKonten<T>>;
type Cadangan<T> = { isian: Isian<T>[]; sumber: Sumber };

/**
 * Draf AI untuk editor Bedah soal dan Diskusi. Draf langsung mengisi form tetapi belum tersimpan;
 * isi sebelum draf AI pertama disimpan supaya Host bisa membuang draf tanpa kehilangan tulisannya.
 */
export function useDrafAi<T extends object>(editor: Editor<T>, sumberAwal: Sumber | null) {
  const [sumber, setSumber] = useState<Sumber>(sumberAwal ?? "manual");
  const [sibuk, setSibuk] = useState(false);
  const [error, setError] = useState("");
  const [cadangan, setCadangan] = useState<Cadangan<T> | null>(null);

  async function minta(buatDraf: () => Promise<T[]>) {
    if (sibuk) return;
    setSibuk(true);
    setError("");
    try {
      const draf = await buatDraf();
      // Draf kedua tidak menimpa cadangan: "Buang draf AI" selalu kembali ke tulisan Host sendiri.
      setCadangan((lama) => lama ?? { isian: editor.isian, sumber });
      editor.gantiSemua(draf);
      setSumber("ai");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Draf AI belum berhasil dibuat. Coba lagi atau tulis manual.");
    } finally {
      setSibuk(false);
    }
  }

  function buang() {
    if (!cadangan || sibuk) return;
    editor.pulihkan(cadangan.isian);
    setSumber(cadangan.sumber);
    setCadangan(null);
    setError("");
  }

  /** Setelah tersimpan, isi lama sudah tidak ada di server, jadi tombol buang disembunyikan. */
  function tersimpan() {
    setCadangan(null);
  }

  return { sumber, sibuk, error, adaDraf: cadangan !== null, minta, buang, tersimpan };
}

export type DrafAi = ReturnType<typeof useDrafAi>;

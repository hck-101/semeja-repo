"use client";

import { useCallback, useEffect, useState } from "react";
import type { Notifikasi } from "@/contracts/moderasi";
import { ambilHalaman, kirimTandaiDibaca } from "./notifikasi-api";

/** Dikirim setelah notifikasi ditandai dibaca supaya lonceng di header memuat ulang jumlahnya. */
export const EVENT_NOTIFIKASI_DIBACA = "semeja:notifikasi-dibaca";

type DaftarState =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "success"; items: Notifikasi[]; nextCursor: string | null };

type MuatLagiState = { state: "idle" | "loading" } | { state: "error"; message: string };

function gabungTanpaDobel(lama: Notifikasi[], baru: Notifikasi[]): Notifikasi[] {
  const sudahAda = new Set(lama.map((item) => item.id));
  return [...lama, ...baru.filter((item) => !sudahAda.has(item.id))];
}

/**
 * Tanda "baru" tetap terlihat di kunjungan ini; server sudah mencatatnya dibaca untuk kunjungan berikutnya.
 * Gagal menandai tidak ditampilkan sebagai error karena daftar tetap bisa dibaca.
 */
async function tandaiYangBelumDibaca(accessToken: string, items: Notifikasi[]): Promise<void> {
  const ids = items.filter((item) => !item.dibaca).map((item) => item.id);
  if (ids.length === 0) return;
  try {
    await kirimTandaiDibaca(accessToken, ids);
    window.dispatchEvent(new Event(EVENT_NOTIFIKASI_DIBACA));
  } catch {
    // Dicoba lagi otomatis saat halaman dibuka berikutnya.
  }
}

export function useNotifikasi(accessToken: string) {
  const [daftar, setDaftar] = useState<DaftarState>({ state: "loading" });
  const [muatLagi, setMuatLagi] = useState<MuatLagiState>({ state: "idle" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    ambilHalaman(accessToken, null, controller.signal)
      .then((halaman) => {
        setDaftar({ state: "success", items: halaman.data, nextCursor: halaman.nextCursor });
        void tandaiYangBelumDibaca(accessToken, halaman.data);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setDaftar({ state: "error", message: error instanceof Error ? error.message : "Notifikasi gagal dimuat." });
      });

    return () => controller.abort();
  }, [accessToken, attempt]);

  const retry = useCallback(() => {
    setDaftar({ state: "loading" });
    setMuatLagi({ state: "idle" });
    setAttempt((value) => value + 1);
  }, []);

  async function loadMore() {
    if (daftar.state !== "success" || !daftar.nextCursor || muatLagi.state === "loading") return;
    setMuatLagi({ state: "loading" });
    try {
      const halaman = await ambilHalaman(accessToken, daftar.nextCursor);
      setDaftar((current) => current.state === "success"
        ? { state: "success", items: gabungTanpaDobel(current.items, halaman.data), nextCursor: halaman.nextCursor }
        : current);
      setMuatLagi({ state: "idle" });
      void tandaiYangBelumDibaca(accessToken, halaman.data);
    } catch (error) {
      setMuatLagi({ state: "error", message: error instanceof Error ? error.message : "Notifikasi lama gagal dimuat." });
    }
  }

  return { daftar, muatLagi, retry, loadMore };
}

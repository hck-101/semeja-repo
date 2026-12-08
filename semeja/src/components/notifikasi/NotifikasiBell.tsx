"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useStudyPreview } from "@/app/(tabs)/_study/study-preview";
import { ambilJumlahBelumDibaca } from "./notifikasi-api";
import { EVENT_NOTIFIKASI_DIBACA } from "./useNotifikasi";
import "./notifikasi.css";

const BATAS_ANGKA = 9;

/** Lonceng di header. Jumlah dimuat ulang tiap pindah halaman; gagal memuat cukup menyembunyikan angka. */
export function NotifikasiBell() {
  // Token selalu ada di dalam (tabs): AkunGate hanya merender isinya setelah sesi login siap.
  const { accessToken } = useStudyPreview();
  const pathname = usePathname();
  const [jumlah, setJumlah] = useState(0);
  const [muatUlang, setMuatUlang] = useState(0);

  useEffect(() => {
    const segarkan = () => setMuatUlang((value) => value + 1);
    window.addEventListener(EVENT_NOTIFIKASI_DIBACA, segarkan);
    return () => window.removeEventListener(EVENT_NOTIFIKASI_DIBACA, segarkan);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    ambilJumlahBelumDibaca(accessToken, controller.signal)
      .then(setJumlah)
      .catch(() => {
        if (!controller.signal.aborted) setJumlah(0);
      });
    return () => controller.abort();
  }, [accessToken, pathname, muatUlang]);

  const tampilJumlah = jumlah > 0;
  const label = tampilJumlah ? `Notifikasi, ${jumlah} belum dibaca` : "Notifikasi";

  return (
    <Link
      href="/notifikasi"
      className="notifikasi-lonceng"
      aria-label={label}
      aria-current={pathname === "/notifikasi" ? "page" : undefined}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4h4" />
      </svg>
      {tampilJumlah && (
        <span className="notifikasi-lonceng__angka" aria-hidden="true">
          {jumlah > BATAS_ANGKA ? `${BATAS_ANGKA}+` : jumlah}
        </span>
      )}
    </Link>
  );
}

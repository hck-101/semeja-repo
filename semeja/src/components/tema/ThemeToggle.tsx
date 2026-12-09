"use client";

// Tombol ganti tema gelap/terang (Client Component). Default mengikuti setelan sistem;
// pilihan manual disimpan di localStorage dan dipasang sebagai <html data-theme>.

import { useSyncExternalStore } from "react";
import { EVENT_TEMA, KUNCI_TEMA } from "./tema";

type Tema = "light" | "dark";

const MEDIA_TERANG = "(prefers-color-scheme: light)";

/** Tema yang sedang tampil: pilihan manual bila ada, kalau tidak ikut sistem. */
function bacaTema(): Tema {
  const pilihan = document.documentElement.dataset.theme;
  if (pilihan === "light" || pilihan === "dark") return pilihan;
  return window.matchMedia(MEDIA_TERANG).matches ? "light" : "dark";
}

/** Berlangganan perubahan tema dari sistem maupun dari tombol tema lain. */
function langganan(onChange: () => void) {
  const media = window.matchMedia(MEDIA_TERANG);
  media.addEventListener("change", onChange);
  window.addEventListener(EVENT_TEMA, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(EVENT_TEMA, onChange);
  };
}

/**
 * Tombol ikon tema di header, di samping kanan lonceng notifikasi (mobile & desktop).
 * @returns Tombol yang mengganti tema ke kebalikan tema yang sedang tampil.
 */
export function ThemeToggle() {
  // Saat render server tema belum diketahui (null), jadi label netral dipakai sampai hidrasi selesai.
  const tema = useSyncExternalStore(langganan, bacaTema, () => null);
  const berikutnya: Tema = tema === "light" ? "dark" : "light";
  const label = tema === null ? "Ganti tema" : berikutnya === "light" ? "Mode terang" : "Mode gelap";

  /** Simpan pilihan, pasang ke <html>, lalu beri tahu tombol tema lain. */
  function gantiTema() {
    document.documentElement.dataset.theme = berikutnya;
    try {
      localStorage.setItem(KUNCI_TEMA, berikutnya);
    } catch {
      // localStorage bisa diblokir (mode privat); tema tetap berganti untuk sesi ini.
    }
    window.dispatchEvent(new Event(EVENT_TEMA));
  }

  const ikon = (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {berikutnya === "light" ? (
        // Ikon matahari: ajakan pindah ke mode terang.
        <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-5v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
      ) : (
        // Ikon bulan: ajakan pindah ke mode gelap.
        <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
      )}
    </svg>
  );

  return (
    <button type="button" className="theme-toggle" onClick={gantiTema} aria-label={label} title={label}>
      {ikon}
    </button>
  );
}

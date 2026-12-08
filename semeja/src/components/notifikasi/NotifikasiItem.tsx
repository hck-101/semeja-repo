import Link from "next/link";
import type { Notifikasi } from "@/contracts/moderasi";

type Ikon = "pin" | "lonceng" | "orang" | "perisai";

const TAMPILAN: Record<Notifikasi["jenis"], { ikon: Ikon; nada: string }> = {
  meja_baru: { ikon: "pin", nada: "teal" },
  meja_batal: { ikon: "lonceng", nada: "oranye" },
  permintaan_gabung: { ikon: "orang", nada: "ungu" },
  permintaan_diterima: { ikon: "orang", nada: "ungu" },
  permintaan_ditolak: { ikon: "orang", nada: "merah" },
  laporan_baru: { ikon: "perisai", nada: "merah" },
  laporan_ditangani: { ikon: "perisai", nada: "teal" },
  dibekukan: { ikon: "perisai", nada: "oranye" },
};

const PATH_IKON: Record<Ikon, string> = {
  pin: "M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Zm0-8a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
  lonceng: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2Zm4 4h4",
  orang: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm-6 9a6 6 0 0 1 12 0m1-9a3 3 0 1 0 0-6m2 15a6 6 0 0 0-3-5.2",
  perisai: "M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6l-7-3Z",
};

const formatWaktu = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

export function NotifikasiItem({ notifikasi }: { notifikasi: Notifikasi }) {
  const { ikon, nada } = TAMPILAN[notifikasi.jenis];
  const baru = !notifikasi.dibaca;

  return (
    <li>
      <Link href={notifikasi.tautan} className="notifikasi-item" data-baru={baru || undefined}>
        <span className={`notifikasi-item__ikon notifikasi-item__ikon--${nada}`} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round">
            <path d={PATH_IKON[ikon]} />
          </svg>
        </span>
        <span className="notifikasi-item__teks">
          <span className="notifikasi-item__judul">
            {baru && <span className="notifikasi-item__penanda">Baru · </span>}
            {notifikasi.judul}
          </span>
          <span className="notifikasi-item__isi">{notifikasi.isi}</span>
          <time className="notifikasi-item__waktu" dateTime={notifikasi.dibuatAt}>
            {formatWaktu.format(new Date(notifikasi.dibuatAt))}
          </time>
        </span>
        <span className="notifikasi-item__panah" aria-hidden="true">›</span>
      </Link>
    </li>
  );
}

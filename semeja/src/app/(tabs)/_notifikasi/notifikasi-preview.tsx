"use client";

import Link from "next/link";
import { createContext, useContext, useState, type ReactNode } from "react";
import type { Notifikasi } from "@/contracts/moderasi";
import { formatJamMeja, formatTanggalMeja } from "../_meja/jadwal-meja";
import { mejaId } from "../_meja/meja-contoh";
import { useMejaPreview } from "../_meja/meja-preview-store";
import styles from "./notifikasi.module.css";

type Entri = Omit<Notifikasi, "dibaca">;

const contoh: Entri[] = [
  { id: "80000000-0000-4000-8000-000000000001", jenis: "meja_batal", judul: "Meja batal otomatis", isi: "Latihan soal · Tidak ada peserta yang mengonfirmasi kehadiran dalam 30 menit.", tautan: `/meja/${mejaId.latihan}/review`, dibuatAt: "2026-12-07T04:30:00.000Z" },
  { id: "80000000-0000-4000-8000-000000000002", jenis: "meja_batal", judul: "Meja dibatalkan oleh pemandu", isi: "Kosakata santai · Buka riwayat untuk melihat alasan.", tautan: `/meja/${mejaId.kosakata}/review`, dibuatAt: "2026-12-07T03:30:00.000Z" },
  { id: "80000000-0000-4000-8000-000000000003", jenis: "meja_baru", judul: "Speaking practice dibuka", isi: "English Club Jaksel · Sabtu, 12 Desember", tautan: `/meja/${mejaId.speaking}`, dibuatAt: "2026-12-06T11:00:00.000Z" },
  { id: "80000000-0000-4000-8000-000000000004", jenis: "permintaan_diterima", judul: "Permintaan bergabung disetujui", isi: "Anda sudah menjadi anggota Ruang Desain UI.", tautan: "/grup", dibuatAt: "2026-12-06T09:00:00.000Z" },
  { id: "80000000-0000-4000-8000-000000000005", jenis: "permintaan_gabung", judul: "Permintaan anggota baru", isi: "Ada permintaan bergabung di English Club Jaksel.", tautan: "/grup", dibuatAt: "2026-12-06T07:30:00.000Z" },
];

const ikon: Record<Notifikasi["jenis"], string> = {
  meja_baru: "+",
  meja_batal: "×",
  permintaan_gabung: "↳",
  permintaan_diterima: "✓",
  permintaan_ditolak: "×",
  laporan_baru: "!",
  laporan_ditangani: "✓",
  dibekukan: "!",
};

const NotifikasiContext = createContext<{
  daftar: Notifikasi[];
  baca: (ids: string[]) => void;
} | null>(null);

export function NotifikasiPreviewProvider({ children }: { children: ReactNode }) {
  const { mejaTerbit } = useMejaPreview();
  const [sudahDibaca, setSudahDibaca] = useState<string[]>([]);
  const entri = mejaTerbit.flatMap<Entri>(({ detail, terbitAt, alasanBatal, notifikasiBatalId }) => {
    if (!terbitAt) return [];
    const baru: Entri = {
      id: detail.id, jenis: "meja_baru", judul: `${detail.topik} dibuka`, isi: detail.grup.nama,
      tautan: `/meja/${detail.id}`, dibuatAt: terbitAt,
    };
    if (detail.status !== "dibatalkan" || !detail.jam.selesaiAt || !notifikasiBatalId) return [baru];

    return [baru, {
      id: notifikasiBatalId, jenis: "meja_batal", judul: `${detail.topik} dibatalkan`,
      isi: alasanBatal || detail.grup.nama, tautan: `/meja/${detail.id}/review`, dibuatAt: detail.jam.selesaiAt,
    }];
  });

  const daftar = [...entri, ...contoh].sort((a, b) => b.dibuatAt.localeCompare(a.dibuatAt))
    .map((item) => ({ ...item, dibaca: sudahDibaca.includes(item.id) }));

  function baca(ids: string[]) {
    setSudahDibaca((current) => [...new Set([...current, ...ids])]);
  }

  return <NotifikasiContext.Provider value={{ daftar, baca }}>{children}</NotifikasiContext.Provider>;
}

function useNotifikasi() {
  const context = useContext(NotifikasiContext);
  if (!context) throw new Error("NotifikasiPreviewProvider is required");
  return context;
}

export function TautanNotifikasi() {
  const { daftar } = useNotifikasi();
  const jumlah = daftar.filter((item) => !item.dibaca).length;

  return (
    <Link href="/notifikasi" className={styles.bellLink} aria-label={jumlah ? `Notifikasi, ${jumlah} belum dibaca` : "Notifikasi"}>
      <span className={styles.bell} aria-hidden="true" />
      {jumlah > 0 && <span className={styles.badge} aria-hidden="true">{jumlah > 9 ? "9+" : jumlah}</span>}
    </Link>
  );
}

export function NotifikasiPreview() {
  const { daftar, baca } = useNotifikasi();
  const [hanyaBaru, setHanyaBaru] = useState(false);
  const belumBaca = daftar.filter((item) => !item.dibaca);
  const hasil = hanyaBaru ? belumBaca : daftar;

  return (
    <div className={styles.page}>
      <header>
        <h1 className="page-title">Notifikasi</h1>
        <p>Kabar dari Meja dan Grup.</p>
      </header>
      <div className={styles.toolbar}>
        <div role="group" aria-label="Saring pemberitahuan" className={styles.filters}>
          <button type="button" aria-pressed={!hanyaBaru} onClick={() => setHanyaBaru(false)}>Semua</button>
          <button type="button" aria-pressed={hanyaBaru} onClick={() => setHanyaBaru(true)}>Belum dibaca ({belumBaca.length})</button>
        </div>
        {belumBaca.length > 0 && <button type="button" className={styles.mark} onClick={() => baca(belumBaca.map((item) => item.id))}>Tandai semua dibaca</button>}
      </div>
      {hasil.length > 0 ? (
        <ul className={styles.list} aria-label="Daftar notifikasi">
          {hasil.map((item) => {
            const dibuat = new Date(item.dibuatAt);
            return (
              <li key={item.id}>
                <Link className={styles.row} href={item.tautan} onClick={() => baca([item.id])}>
                  <span className={styles.icon} data-jenis={item.jenis} aria-hidden="true">{ikon[item.jenis]}</span>
                  <span className={styles.info}>
                    <strong>{item.judul}</strong>
                    <span>{item.isi}</span>
                    <small>{formatTanggalMeja.format(dibuat)} · {formatJamMeja.format(dibuat)} WIB</small>
                  </span>
                  {!item.dibaca && <span className={styles.unread}>Baru</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="empty-panel" role="status">Semua notifikasi sudah dibaca.</p>}
    </div>
  );
}

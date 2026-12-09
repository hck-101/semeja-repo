"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RiwayatMeja } from "@/contracts/meja";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import { useStudyPreview } from "../_study/study-preview";
import { formatJamMeja, formatTanggalMeja } from "./jadwal-meja";
import styles from "./review-meja.module.css";

export function RiwayatMejaLive() {
  const { accessToken } = useStudyPreview();
  const [hasil, setHasil] = useState<{ data: RiwayatMeja } | { gagal: string } | null>(null);
  const [ulangan, setUlangan] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestMeja("/api/meja/riwayat", RiwayatMeja, { token: accessToken, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch((e) => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagal(e) }); });
    return () => controller.abort();
  }, [accessToken, ulangan]);

  return (
    <div className={styles.page}>
      <TombolNavigasi href="/profil">Profil</TombolNavigasi>
      <header className={styles.heading}>
        <h1 className="page-title">Riwayat Meja</h1>
        <p>Meja yang sudah selesai atau dibatalkan.</p>
      </header>
      {!hasil && <p className="empty-panel" role="status">Memuat riwayat Meja…</p>}
      {hasil && "gagal" in hasil && (
        <div className={styles.actions}>
          <p className="empty-panel" role="alert">{hasil.gagal}</p>
          <button type="button" className={styles.secondary} onClick={() => {
            setHasil(null);
            setUlangan((n) => n + 1);
          }}>Coba lagi</button>
        </div>
      )}
      {hasil && "data" in hasil && (hasil.data.length ? (
        <ul className={styles.history} aria-label="Daftar riwayat Meja">
          {hasil.data.map((meja) => {
            const selesai = meja.status === "selesai";
            const mulai = new Date(meja.mulaiRencana);
            return (
              <li key={meja.id}>
                <Link className={styles.historyRow} href={`/meja/${meja.id}/review`}>
                  <span className={styles.historyIcon} data-selesai={selesai} aria-hidden="true">{selesai ? "✓" : "×"}</span>
                  <span className={styles.historyInfo}>
                    <strong>{meja.topik}</strong>
                    <small>{meja.grup.nama} · {formatTanggalMeja.format(mulai)}, {formatJamMeja.format(mulai)} WIB</small>
                    <small>{selesai ? `Selesai · ${meja.jumlahHadir} orang hadir` : "Dibatalkan"}</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="empty-panel">Riwayat Meja masih kosong.</p>)}
    </div>
  );
}

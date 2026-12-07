"use client";

import Link from "next/link";
import { formatJamMeja, formatTanggalMeja } from "./jadwal-meja";
import { bisaKelolaMeja, mejaBerakhir } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import styles from "./review-meja.module.css";

export function RiwayatMejaPreview() {
  const { semuaMeja } = useMejaPreview();
  const riwayat = semuaMeja
    .filter(({ detail }) => mejaBerakhir(detail.status) && (bisaKelolaMeja(detail) || detail.saya.sudahGabung || detail.saya.checkinAt))
    .sort((a, b) => Date.parse(b.detail.jam.selesaiAt ?? b.detail.mulaiRencana) - Date.parse(a.detail.jam.selesaiAt ?? a.detail.mulaiRencana));

  return (
    <div className={styles.page}>
      <Link className={styles.back} href="/profil">← Profil</Link>
      <header className={styles.heading}>
        <h1 className="page-title">Riwayat Meja</h1>
        <p>Meja yang sudah selesai atau dibatalkan.</p>
      </header>
      {riwayat.length ? (
        <ul className={styles.history} aria-label="Daftar riwayat Meja">
          {riwayat.map(({ detail, pesertaDemo }) => {
            const selesai = detail.status === "selesai";
            const mulai = new Date(detail.mulaiRencana);
            return (
              <li key={detail.id}>
                <Link className={styles.historyRow} href={`/meja/${detail.id}/review`}>
                  <span className={styles.historyIcon} data-selesai={selesai} aria-hidden="true">{selesai ? "✓" : "×"}</span>
                  <span className={styles.historyInfo}>
                    <strong>{detail.topik}</strong>
                    <small>{detail.grup.nama} · {formatTanggalMeja.format(mulai)}, {formatJamMeja.format(mulai)} WIB</small>
                    <small>{selesai ? `Selesai · ${detail.jumlahHadir + Number(Boolean(pesertaDemo))} orang hadir` : "Dibatalkan"}</small>
                  </span>
                  <span aria-hidden="true">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="empty-panel">Riwayat Meja masih kosong.</p>}
    </div>
  );
}

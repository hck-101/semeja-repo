"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { bisaKelolaMeja, jumlahHadirPratinjau, masukPesertaDemo, mejaBerakhir } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import styles from "./qr-meja.module.css";

type QrProps = { topik: string; onBack: () => void };

export function ScannerQrPreview({ topik, onBack, onSuccess }: QrProps & { onSuccess: () => void }) {
  const [gagal, setGagal] = useState(false);
  const judul = useRef<HTMLHeadingElement>(null);

  useEffect(() => { judul.current?.focus(); }, [gagal]);

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke detail</TombolNavigasi>
      <section className="retro-panel" aria-labelledby="judul-scan">
        <h1 id="judul-scan" ref={judul} tabIndex={-1} className="panel-title">Konfirmasi kehadiran</h1>
        <div className={styles.body}>
          <div className={styles.copy}>
            <p className={styles.topic}>{topik}</p>
            <h2>{gagal ? "QR belum terbaca" : "Pindai kode QR dari pemandu"}</h2>
            <p>{gagal
              ? "Pastikan QR masih berlaku dan seluruh kode berada di dalam bingkai."
              : "Arahkan kamera ke kode QR yang ditampilkan pemandu saat Anda tiba."}</p>
          </div>
          <div className={styles.viewfinder} data-gagal={gagal} aria-hidden="true"><span /></div>
          <div className={styles.actions}>
            {gagal ? (
              <button type="button" className={styles.primary} onClick={() => setGagal(false)}>Coba lagi</button>
            ) : (
              <>
                <button type="button" className={styles.primary} onClick={onSuccess}>Simulasikan pemindaian kode QR</button>
                <button type="button" className={styles.secondary} onClick={() => setGagal(true)}>Coba QR gagal</button>
              </>
            )}
          </div>
          <p className={styles.note}>Pratinjau konfirmasi kehadiran melalui simulasi pemindaian kode QR.</p>
        </div>
      </section>
    </div>
  );
}

export function QrHostPreview({ mejaId, topik, onBack }: QrProps & { mejaId: string }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const [mencoba, setMencoba] = useState(false);
  const judul = useRef<HTMLHeadingElement>(null);
  const meja = semuaMeja.find(item => item.detail.id === mejaId);

  useEffect(() => {
    if (!mencoba) judul.current?.focus();
  }, [mencoba]);

  if (!meja || !bisaKelolaMeja(meja.detail) || mejaBerakhir(meja.detail.status)) {
    return <TombolNavigasi onClick={onBack}>Kembali ke Meja</TombolNavigasi>;
  }

  const berhasil = Boolean(meja.pesertaDemo?.checkinAt);

  if (mencoba) {
    return <ScannerQrPreview topik={topik}
      onBack={() => setMencoba(false)}
      onSuccess={() => {
        const waktu = new Date();
        ubahMeja(mejaId, current => masukPesertaDemo(current, waktu));
        setMencoba(false);
      }}
    />;
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke Meja</TombolNavigasi>
      <h1 className="page-title" ref={judul} tabIndex={-1}>Kode QR kehadiran</h1>
      <p className={styles.hostContext}>{topik} · Tampilan pemandu dan pendamping pemandu</p>
      <section className={`retro-panel ${styles.hostPanel}`} aria-labelledby="judul-qr-host">
        <h2 id="judul-qr-host" className="panel-title">QR kedatangan</h2>
        <div className={styles.body}>
          <Image src="/qr-checkin-demo.png" width={330} height={330} className={styles.qr} unoptimized alt="Contoh kode QR kehadiran" />
          <p><strong>QR simulasi</strong></p>
          <p>Tampilkan kode ini saat peserta tiba di lokasi Meja.</p>
          <p>{jumlahHadirPratinjau(meja)} peserta sudah mengonfirmasi kehadiran</p>
          {berhasil
            ? <p className={styles.feedback} role="status">Kehadiran peserta pada pratinjau telah dikonfirmasi.</p>
            : <button type="button" className={styles.primary} onClick={() => setMencoba(true)}>Coba sebagai peserta</button>}
        </div>
      </section>
    </div>
  );
}

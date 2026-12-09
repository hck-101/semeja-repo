"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import jsQR from "jsqr";
import Image from "next/image";
import QRCode from "qrcode";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { CheckinRespons, QrRespons } from "@/contracts/meja";
import { dengarMeja, MejaApiError, pesanGagal, requestMeja } from "@/lib/meja-client";
import styles from "../../_meja/qr-meja.module.css";
import kamera from "./kehadiran.module.css";

const SEGARKAN_QR_MS = 50_000;
const JEDA_SCAN_MS = 250;

type QrLiveProps = { mejaId: string; topik: string; accessToken: string; onBack: () => void };

// Layar Host/co-host: QR dari GET /qr, diminta ulang tiap 50 detik supaya selalu di jendela token yang sah
export function QrHostLive({ mejaId, topik, jumlahHadir, accessToken, onBack }: QrLiveProps & { jumlahHadir: number }) {
  const [gambar, setGambar] = useState<string | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [ulangan, setUlangan] = useState(0);
  const [hadir, setHadir] = useState(jumlahHadir);
  const [terakhir, setTerakhir] = useState<string | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);

  useEffect(() => { judul.current?.focus(); }, []);

  useEffect(() => {
    const controller = new AbortController();
    const muat = () =>
      requestMeja(`/api/meja/${mejaId}/qr`, QrRespons, { token: accessToken, signal: controller.signal })
        .then(({ token }) => QRCode.toDataURL(token, { width: 330, margin: 1, errorCorrectionLevel: "M" }))
        .then((src) => { setGambar(src); setGagal(null); })
        .catch((e) => { if (!controller.signal.aborted) setGagal(pesanGagal(e)); });
    void muat();
    const timer = window.setInterval(muat, SEGARKAN_QR_MS);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [mejaId, accessToken, ulangan]);

  useEffect(() => dengarMeja(mejaId, { checkin: (e) => { setHadir(e.jumlahHadir); setTerakhir(e.profil.nama); } }), [mejaId]);

  // Layar HP Host dijaga tetap menyala selama QR ditampilkan (jika browser mendukung)
  useEffect(() => {
    let kunci: WakeLockSentinel | null = null;
    navigator.wakeLock?.request("screen").then((k) => { kunci = k; }).catch(() => {});
    return () => void kunci?.release();
  }, []);

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke Meja</TombolNavigasi>
      <h1 className="page-title" ref={judul} tabIndex={-1}>Kode QR kehadiran</h1>
      <p className={styles.hostContext}>{topik} · Tampilan pemandu dan pendamping pemandu</p>
      <section className={`retro-panel ${styles.hostPanel}`} aria-labelledby="judul-qr-host">
        <h2 id="judul-qr-host" className="panel-title">QR kedatangan</h2>
        <div className={styles.body}>
          {gambar ? (
            <Image src={gambar} width={330} height={330} className={styles.qr} unoptimized alt="Kode QR kehadiran Meja" />
          ) : !gagal && <p role="status">Menyiapkan QR…</p>}
          {gagal && (
            <>
              <p role="alert">{gagal}</p>
              <button type="button" className={styles.secondary} onClick={() => setUlangan((n) => n + 1)}>Coba lagi</button>
            </>
          )}
          <p>Tampilkan kode ini saat peserta tiba di lokasi Meja. Kode diperbarui secara otomatis setiap menit.</p>
          <p><strong>{hadir} peserta sudah mengonfirmasi kehadiran</strong></p>
          {terakhir && <p className={styles.feedback} role="status">{terakhir} baru saja mengonfirmasi kehadiran.</p>}
        </div>
      </section>
    </div>
  );
}

type TahapScan = "kamera" | "mengirim" | { gagal: string };

// Layar peserta: kamera membaca QR Host (jsQR), lalu token dikirim ke POST /checkin
export function ScannerQrLive({ mejaId, topik, accessToken, onBack, onBerhasil }: QrLiveProps & { onBerhasil: () => void }) {
  const [tahap, setTahap] = useState<TahapScan>("kamera");
  const [kameraGagal, setKameraGagal] = useState<string | null>(null);
  const [kode, setKode] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  const memindai = tahap === "kamera" && !kameraGagal;

  useEffect(() => { judul.current?.focus(); }, [tahap]);

  // Pesan gagal dibedakan: kode dari kamera vs kode yang ditempel manual
  const kirim = async (token: string, manual = false) => {
    setTahap("mengirim");
    try {
      await requestMeja(`/api/meja/${mejaId}/checkin`, CheckinRespons, { token: accessToken, method: "POST", body: { token } });
      onBerhasil();
    } catch (e) {
      if (e instanceof MejaApiError && e.code === "ALREADY_CHECKED_IN") return onBerhasil();
      setTahap({
        gagal: e instanceof MejaApiError && e.code === "INVALID_QR_TOKEN"
          ? manual ? "Kode tidak dikenali atau sudah kedaluwarsa. Minta kode terbaru dari pemandu." : "Pastikan QR masih berlaku dan seluruh kode berada di dalam bingkai."
          : pesanGagal(e),
      });
    }
  };
  const kirimRef = useRef(kirim);
  useEffect(() => { kirimRef.current = kirim; });

  useEffect(() => {
    if (!memindai) return;
    let aktif = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    const kanvas = document.createElement("canvas");
    const konteks = kanvas.getContext("2d", { willReadFrequently: true });

    // Frame diperkecil (maks. 480 px) supaya pemindaian ringan di HP
    const pindai = () => {
      const v = video.current;
      if (!aktif || !v || !konteks) return;
      if (v.readyState >= v.HAVE_CURRENT_DATA && v.videoWidth > 0) {
        const skala = Math.min(1, 480 / v.videoWidth);
        kanvas.width = Math.round(v.videoWidth * skala);
        kanvas.height = Math.round(v.videoHeight * skala);
        konteks.drawImage(v, 0, 0, kanvas.width, kanvas.height);
        const hasil = jsQR(konteks.getImageData(0, 0, kanvas.width, kanvas.height).data, kanvas.width, kanvas.height, { inversionAttempts: "dontInvert" });
        if (hasil?.data) return void kirimRef.current(hasil.data);
      }
      timer = window.setTimeout(pindai, JEDA_SCAN_MS);
    };

    if (!navigator.mediaDevices?.getUserMedia) {
      queueMicrotask(() => setKameraGagal("Kamera tidak tersedia di peramban ini."));
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        stream = s;
        if (!aktif || !video.current) return s.getTracks().forEach((t) => t.stop());
        video.current.srcObject = s;
        return video.current.play().then(pindai);
      })
      .catch((e: unknown) => {
        if (!aktif) return;
        setKameraGagal(e instanceof DOMException && e.name === "NotAllowedError"
          ? "Izin kamera ditolak. Izinkan kamera di pengaturan peramban lalu coba lagi."
          : "Kamera tidak dapat dibuka di perangkat ini.");
      });

    return () => {
      aktif = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [memindai]);

  const kirimManual = (e: FormEvent) => {
    e.preventDefault();
    if (kode.trim()) void kirim(kode.trim(), true);
  };

  const gagal = typeof tahap === "object" ? tahap.gagal : null;
  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke detail</TombolNavigasi>
      <section className="retro-panel" aria-labelledby="judul-scan">
        <h1 id="judul-scan" ref={judul} tabIndex={-1} className="panel-title">Konfirmasi kehadiran</h1>
        <div className={styles.body}>
          <div className={styles.copy}>
            <p className={styles.topic}>{topik}</p>
            <h2>{gagal ? "QR belum terbaca" : tahap === "mengirim" ? "Mencatat kehadiran…" : "Pindai kode QR dari pemandu"}</h2>
            <p role={gagal || kameraGagal ? "alert" : undefined}>
              {gagal ?? kameraGagal ?? "Arahkan kamera ke kode QR yang ditampilkan pemandu saat Anda tiba."}
            </p>
          </div>
          <div className={`${styles.viewfinder} ${kamera.layar}`} data-gagal={Boolean(gagal || kameraGagal)}>
            {memindai && <video ref={video} className={kamera.video} muted playsInline aria-label="Pratinjau kamera" />}
            <span className={kamera.bingkai} aria-hidden="true" />
          </div>
          {(gagal || kameraGagal) && (
            <div className={styles.actions}>
              <button type="button" className={styles.primary} onClick={() => { setKameraGagal(null); setTahap("kamera"); }}>Coba lagi</button>
            </div>
          )}
          {kameraGagal && (
            <form className={kamera.manual} onSubmit={kirimManual}>
              <label htmlFor="kode-qr">Atau tempel kode QR</label>
              <input id="kode-qr" value={kode} onChange={(e) => setKode(e.target.value)} autoComplete="off" />
              <button type="submit" className={styles.secondary} disabled={!kode.trim()}>Kirim kode</button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

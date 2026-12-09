"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { KAPASITAS_LIGA, LigaMingguan, NAMA_TINGKAT_LIGA } from "@/contracts/liga";
import { requestAkun } from "@/lib/akun-client";
import { useStudyPreview } from "../_study/study-preview";
import studyStyles from "../_study/study.module.css";
import styles from "./liga.module.css";

const PERBARUI_MS = 10_000;
const formatTanggal = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });

type Pengukuran = { data: LigaMingguan; diterimaPada: number };

function waktuLiga(detik: number) {
  const jam = Math.floor(detik / 3600);
  const menit = Math.floor(detik / 60) % 60;
  return `${jam}\u00a0jam ${menit}\u00a0menit ${detik % 60}\u00a0detik`;
}

export function LigaLive() {
  const { accessToken } = useStudyPreview();
  const [pengukuran, setPengukuran] = useState<Pengukuran | null>(null);
  const [gagal, setGagal] = useState("");
  const [gabung, setGabung] = useState(false);
  const [ulangan, setUlangan] = useState(0);
  const [waktu, setWaktu] = useState(0);
  const kelompok = pengukuran?.data.kelompok;
  const sudahGabung = Boolean(kelompok);

  useEffect(() => {
    if (!accessToken) return;
    const controller = new AbortController();
    requestAkun("/api/liga", LigaMingguan, { token: accessToken, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setPengukuran({ data, diterimaPada: performance.now() }); })
      .catch(() => { if (!controller.signal.aborted) setGagal("Liga gagal dimuat. Coba lagi."); });
    return () => controller.abort();
  }, [accessToken, ulangan]);

  useEffect(() => {
    if (!accessToken || !sudahGabung) return;
    const controller = new AbortController();
    let jadwal: ReturnType<typeof setTimeout>;
    async function perbarui() {
      try {
        const data = await requestAkun("/api/liga", LigaMingguan, { token: accessToken, signal: controller.signal });
        if (controller.signal.aborted) return;
        setPengukuran({ data, diterimaPada: performance.now() });
        setGagal("");
      } catch {
        if (!controller.signal.aborted) setGagal("Peringkat belum dapat diperbarui. Mencoba lagi.");
      } finally {
        if (!controller.signal.aborted) jadwal = setTimeout(perbarui, PERBARUI_MS);
      }
    }
    jadwal = setTimeout(perbarui, PERBARUI_MS);
    const jam = setInterval(() => setWaktu(performance.now()), 1000);
    return () => {
      controller.abort();
      clearTimeout(jadwal);
      clearInterval(jam);
    };
  }, [accessToken, sudahGabung]);

  async function gabungLiga() {
    if (!accessToken) return;
    setGabung(true);
    setGagal("");
    try {
      const data = await requestAkun("/api/liga", LigaMingguan, { token: accessToken, method: "POST" });
      setPengukuran({ data, diterimaPada: performance.now() });
    } catch {
      setGagal("Gagal bergabung ke Liga. Coba lagi.");
    } finally {
      setGabung(false);
    }
  }

  const periode = pengukuran?.data;
  const lewat = pengukuran ? Math.max(0, Math.min(waktu - pengukuran.diterimaPada, PERBARUI_MS)) : 0;
  const diukurPada = periode ? Date.parse(periode.diukurAt) : 0;
  const saya = kelompok?.peringkat.find((baris) => baris.isSaya);
  const keteranganZona = kelompok && [
    kelompok.kuotaNaik > 0 && `${kelompok.kuotaNaik} teratas naik`,
    kelompok.kuotaTurun > 0 && `${kelompok.kuotaTurun} terbawah turun`,
  ].filter(Boolean).join(" · ");

  return (
    <div className={studyStyles.narrow} data-aksen="liga">
      <header className={studyStyles.heading}>
        <div>
          <h1 className="page-title">Liga Mingguan</h1>
          {periode && <p>{formatTanggal.formatRange(new Date(periode.mulaiAt), new Date(Date.parse(periode.berakhirAt) - 1))} WIB</p>}
        </div>
        {saya && kelompok && <span className={styles.ringkasan}>Peringkat {saya.peringkat} / {kelompok.jumlahPeserta}</span>}
      </header>

      {gagal && <p role="alert" className={styles.pesan}>{gagal}</p>}
      {!periode ? (
        gagal ? <button type="button" className={studyStyles.primary} onClick={() => { setGagal(""); setUlangan(ulangan + 1); }}>Coba lagi</button>
          : <p className="empty-panel" role="status">Memuat Liga…</p>
      ) : !kelompok ? (
        <section className="retro-panel" aria-labelledby="gabung-liga">
          <h2 id="gabung-liga" className="panel-title">Gabung minggu ini</h2>
          <div className={styles.pengantar}>
            <p>Waktu belajar mandiri dan Meja menentukan peringkat Anda. Setiap kelompok berisi hingga {KAPASITAS_LIGA} peserta.</p>
            <button type="button" className={studyStyles.primary} onClick={() => void gabungLiga()} disabled={gabung}>
              {gabung ? "Sedang bergabung…" : "Gabung Liga"}
            </button>
          </div>
        </section>
      ) : (
        <section className="retro-panel" aria-labelledby="papan-liga">
          <h2 id="papan-liga" className="panel-title">{NAMA_TINGKAT_LIGA[kelompok.tingkat - 1]}</h2>
          <div className={styles.aturan}>
            <p>{kelompok.jumlahPeserta} dari {KAPASITAS_LIGA} peserta</p>
            {keteranganZona && <p>{keteranganZona}</p>}
          </div>
          <ol className={styles.papan} aria-label="Peringkat Liga">
            {kelompok.peringkat.map((baris) => {
              const sisa = baris.bertambahSampai ? Date.parse(baris.bertambahSampai) - diukurPada : 0;
              const bertambah = Math.floor(Math.min(lewat, Math.max(0, sisa)) / 1000);
              const naik = baris.peringkat <= kelompok.kuotaNaik;
              const turun = baris.peringkat > kelompok.jumlahPeserta - kelompok.kuotaTurun;
              return (
                <li key={baris.profil.id} value={baris.peringkat} className={styles.baris} data-saya={baris.isSaya}>
                  <span className={styles.posisi} data-zona={naik ? "naik" : turun ? "turun" : undefined}>{baris.peringkat}</span>
                  <div className={styles.identitas}>
                    <strong>{baris.profil.nama}{baris.isSaya && " (Anda)"}</strong>
                    <span>@{baris.profil.username}{naik ? " · Zona naik" : turun ? " · Zona turun" : ""}</span>
                  </div>
                  <div className={styles.waktu}>
                    <span>{waktuLiga(baris.detik + bertambah)}</span>
                    {sisa > lewat && <small>Timer aktif</small>}
                  </div>
                </li>
              );
            })}
          </ol>
          <div className={styles.aksi}><Link href="/" className={studyStyles.secondary}>Buka Timer</Link></div>
        </section>
      )}
    </div>
  );
}

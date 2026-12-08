"use client";

import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { memakaiPenampil } from "@/contracts/challenge";
import { detikMeja, detikPeserta, detikSegmen, formatTimer, segmenBerikutnya, segmenMolor } from "@/contracts/clock";
import type { AksiJamMeja } from "@/contracts/enums";
import { JamRespons, LewatiSegmenRespons, type MejaDetail, type Segmen } from "@/contracts/meja";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import { formatJamMeja, labelAktivitas } from "../../_meja/jadwal-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { EditSegmen } from "../../grup/_ui/buka-meja-pilihan";
import styles from "../../_meja/rundown-meja.module.css";

type Layar = "utama" | "tambah" | "lewati" | "selesai";
const judulLayar = { tambah: "Tambah segmen di akhir", lewati: "Lewati segmen", selesai: "Selesaikan Meja" };
const labelStatusSegmen: Record<Segmen["status"], string> = { menunggu: "Menunggu", berjalan: "Sedang berjalan", selesai: "Selesai", dilewati: "Dilewati" };

type Props = {
  meja: MejaDetail;
  accessToken: string;
  selisih: number;
  onBack: () => void;
  onQr: () => void;
  onPenampil: (segmenId: string) => void;
  onJam: (hasil: JamRespons) => void;
  onSegmen: (segmen: Segmen[]) => void;
};

function RingkasanSegmen({ label, segmen, realita }: { label: string; segmen?: Segmen; realita?: number | null }) {
  return (
    <div className={styles.segmentCard}>
      <h2>{label}</h2>
      <strong>{segmen ? labelAktivitas[segmen.aktivitas] : "Belum ada"}</strong>
      {segmen && <p>{realita != null ? `${formatTimer(realita)} / ` : ""}Rencana {segmen.durasiRencanaMenit} mnt</p>}
    </div>
  );
}

// Rundown Meja sungguhan: Host menjalankan jam & segmen lewat API, peserta melihat jam dan waktunya (dihitung clock.ts)
export function RundownLive({ meja, accessToken, selisih, onBack, onQr, onPenampil, onJam, onSegmen }: Props) {
  const [layar, setLayar] = useState<Layar>("utama");
  const [mengirim, setMengirim] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  const waktu = useWaktuMeja();

  useEffect(() => { judul.current?.focus(); }, [layar, meja.status]);

  const { jam, segmen, status } = meja;
  // Jam HP dikoreksi ke jam server, dan tidak pernah lebih awal dari data jam terakhir (supaya timer tidak naik sesaat setelah jeda)
  const now = new Date(Math.max(waktu + selisih, Date.parse(jam.serverNow)));
  const host = meja.saya.isHost || meja.saya.isCohost;
  const labelPengelola = meja.saya.isHost ? "Host" : "co-host";
  const berakhir = status === "selesai" || status === "dibatalkan";
  const sedangJalan = !berakhir && status !== "terjadwal";
  const aktif = segmen.find((s) => s.id === jam.segmenAktifId);
  const berikutId = segmenBerikutnya(segmen, jam.segmenAktifId)?.id;
  const berikutnya = segmen.find((s) => s.id === berikutId);
  const terakhir = segmen.findLast((s) => s.status === "selesai");
  const menunggu = segmen.filter((s) => s.status === "menunggu");
  const realitaAktif = aktif ? detikSegmen(aktif, jam, now) ?? 0 : 0;
  const sisa = aktif ? aktif.durasiRencanaMenit * 60 - realitaAktif : 0;
  const molor = aktif ? segmenMolor(aktif, jam, now) : false;
  const waktuku = detikPeserta(jam, meja.saya.mejaDetikSaatCheckin ?? 0, null, now);
  const lokasi = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat.nama : meja.lokasi.area.label;
  const statusTimer = status === "jeda" ? "Dijeda" : status === "istirahat" ? "Istirahat terjadwal" : status === "terjadwal" ? "Terjadwal" : "Berlangsung";

  const tampilkan = (next: Layar) => {
    setError(null);
    setLayar(next);
    window.scrollTo(0, 0);
  };

  async function kirim<T>(path: string, schema: z.ZodType<T>, body: object, lanjut: (hasil: T) => void) {
    setMengirim(true);
    setError(null);
    try {
      lanjut(await requestMeja(path, schema, { token: accessToken, method: "POST", body }));
      tampilkan("utama");
    } catch (e) {
      setError(pesanGagal(e));
    } finally {
      setMengirim(false);
    }
  }
  const jamAksi = (aksi: AksiJamMeja) => kirim(`/api/meja/${meja.id}/clock`, JamRespons, { aksi }, onJam);
  const ubahSegmen = (path: string, body: object) => kirim(path, LewatiSegmenRespons, body, (h) => onSegmen(h.segmen));

  if (berakhir) {
    const dibatalkan = status === "dibatalkan";
    return (
      <div className={styles.page}>
        <button type="button" className={styles.back} onClick={onBack}>← Kembali ke Meja</button>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{dibatalkan ? "Meja dibatalkan" : "Meja selesai"}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${dibatalkan ? styles.cancelCard : styles.doneCard}`}>
          <h2 className="panel-title">{dibatalkan ? "Status Meja" : "Ringkasan sesi"}</h2>
          <div className={styles.body}>
            {dibatalkan ? <p>Sesi belajar ini dibatalkan.</p> : host ? (
              <>
                <p className={styles.bigNumber}>{formatTimer(detikMeja(jam, now))}</p>
                <p>Waktu belajar Meja</p>
                <p>{meja.jumlahHadir} orang check-in</p>
              </>
            ) : meja.saya.checkinAt ? (
              <>
                <p className={styles.bigNumber}>{formatTimer(waktuku)}</p>
                <p>Waktu belajarmu tersimpan di statistik.</p>
              </>
            ) : <p>Kamu tidak check-in di Meja ini.</p>}
          </div>
        </section>
      </div>
    );
  }

  if (!host && !meja.saya.checkinAt) {
    return (
      <div className={styles.page}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>Rundown Meja</h1>
        <p>Check-in dulu untuk mengikuti sesi ini.</p>
        <button type="button" className={styles.secondary} onClick={onBack}>Kembali ke detail Meja</button>
      </div>
    );
  }

  if (layar !== "utama" && host) {
    return (
      <div className={styles.page}>
        <button type="button" className={styles.back} onClick={() => tampilkan("utama")}>← Kembali ke rundown</button>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{judulLayar[layar]}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${styles.actionPanel}`} aria-label={judulLayar[layar]}>
          <h2 className="panel-title">Kontrol {labelPengelola}</h2>
          {error && <p className={styles.body} role="alert">{error}</p>}
          {layar === "tambah" && (
            <EditSegmen kontenTerkunci={sedangJalan || now.getTime() >= Date.parse(meja.mulaiRencana)} onSimpan={(input) => {
              if (!mengirim) void ubahSegmen(`/api/meja/${meja.id}/segmen`, input);
            }} />
          )}
          {layar === "lewati" && (
            <div className={styles.body}>
              <p>Pilih segmen yang ingin dilewati.</p>
              <ul className={styles.upcoming}>
                {menunggu.map((s) => (
                  <li key={s.id}>
                    <span><strong>{labelAktivitas[s.aktivitas]}</strong><small>{s.durasiRencanaMenit} menit</small></span>
                    <button type="button" className={styles.secondary} disabled={mengirim} aria-label={`Lewati ${labelAktivitas[s.aktivitas]} segmen ${s.urutan}`}
                      onClick={() => void ubahSegmen(`/api/meja/${meja.id}/segmen/${s.id}/lewati`, {})}>Lewati</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {layar === "selesai" && (
            <div className={styles.body}>
              <p>Jam Meja berhenti dan waktu belajar semua peserta yang check-in disimpan ke statistik.</p>
              <button type="button" className={styles.primary} disabled={mengirim} onClick={() => void jamAksi("selesai")}>
                {mengirim ? "Menyimpan…" : "Selesaikan Meja sekarang"}
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke Meja</button>
      <header className={styles.header}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{sedangJalan ? "Meja Berlangsung" : meja.topik}</h1>
        <p className={styles.subtitle}>{sedangJalan && `${meja.topik} · `}{host ? labelPengelola : "Peserta"} · {lokasi}</p>
      </header>

      <div className={styles.columns}>
        <section className={`${styles.stack} ${styles.main}`} aria-label="Rundown Meja">
          <div className={styles.overview}>
            <RingkasanSegmen label="Selesai" segmen={terakhir} realita={terakhir && detikSegmen(terakhir, jam, now)} />
            <RingkasanSegmen label="Sekarang" segmen={aktif} realita={molor ? realitaAktif : undefined} />
            <RingkasanSegmen label="Berikutnya" segmen={berikutnya} />
          </div>

          <section className={`retro-panel ${styles.clock}`} aria-labelledby="judul-jam-segmen">
            <h2 id="judul-jam-segmen" className="panel-title">Waktu segmen</h2>
            <div className={styles.body}>
              <div className={styles.clockRow}>
                <p className={styles.bigNumber} role="timer" aria-label="Waktu segmen" data-molor={molor}>
                  {sisa < 0 ? "+" : ""}{formatTimer(Math.abs(sisa))}
                </p>
                <span className={styles.status} role="status">{statusTimer}</span>
              </div>
              {molor && <p>Segmen melewati durasi rencana.</p>}
              {status === "jeda" && <p>Waktu segmen dan waktu belajar berhenti selama jeda.</p>}
              {status === "istirahat" && <p>Waktu belajar berhenti selama istirahat.</p>}
              {status === "terjadwal" && <p>Jadwal mulai {formatJamMeja.format(new Date(meja.mulaiRencana))} WIB.</p>}
              {aktif?.topik && <p><strong>{aktif.topik}</strong></p>}
              {aktif?.catatan && <p>{aktif.catatan}</p>}
              {aktif?.status === "berjalan" && aktif.jumlahKonten > 0 && memakaiPenampil(aktif.aktivitas)
                && (host || meja.saya.checkinAt) && (
                  <button type="button" className={styles.primary} onClick={() => onPenampil(aktif.id)}>
                    Buka penampil {labelAktivitas[aktif.aktivitas]}
                  </button>
              )}
            </div>
          </section>
        </section>

        <aside className={`${styles.side} ${styles.stack}`}>
          {host ? (
            <section className="retro-panel" aria-labelledby="judul-kontrol-host">
              <h2 id="judul-kontrol-host" className="panel-title">Kontrol {labelPengelola}</h2>
              <div className={styles.body}>
                {error && <p role="alert">{error}</p>}
                {status === "terjadwal" ? (
                  <button type="button" className={styles.primary} disabled={mengirim || !berikutnya} onClick={() => void jamAksi("mulai")}>Mulai Meja</button>
                ) : status === "jeda" ? (
                  <button type="button" className={styles.primary} disabled={mengirim} onClick={() => void jamAksi("lanjut")}>Lanjutkan segmen</button>
                ) : berikutnya ? (
                  <button type="button" className={styles.primary} disabled={mengirim} onClick={() => void jamAksi("berikutnya")}>Lanjut ke {labelAktivitas[berikutnya.aktivitas]}</button>
                ) : (
                  <button type="button" className={styles.primary} disabled={mengirim} onClick={() => tampilkan("selesai")}>Selesaikan Meja</button>
                )}
                <div className={styles.controls}>
                  {status === "berlangsung" && <button type="button" className={styles.secondary} disabled={mengirim} onClick={() => void jamAksi("jeda")}>Jeda segmen</button>}
                  {sedangJalan && (berikutnya || status === "jeda") && <button type="button" className={styles.secondary} onClick={() => tampilkan("selesai")}>Selesaikan Meja</button>}
                </div>
                <button type="button" className={styles.secondary} onClick={() => tampilkan("tambah")}>+ Segmen di akhir</button>
                {menunggu.length > (status === "terjadwal" ? 1 : 0) && (
                  <button type="button" className={styles.secondary} onClick={() => tampilkan("lewati")}>Lewati segmen</button>
                )}
                <button type="button" className={styles.attendance} onClick={onQr}>
                  <strong>QR kedatangan</strong><span>{meja.jumlahHadir} orang check-in</span>
                </button>
              </div>
            </section>
          ) : (
            <section className="retro-panel" aria-labelledby="judul-kehadiran-peserta">
              <h2 id="judul-kehadiran-peserta" className="panel-title">Kehadiran peserta</h2>
              <div className={styles.body}>
                <div className={styles.feedback}>
                  <strong role="timer" aria-label="Waktumu">Waktumu {formatTimer(waktuku)}</strong>
                  {meja.saya.checkinAt && <p>Check-in {formatJamMeja.format(new Date(meja.saya.checkinAt))} WIB</p>}
                </div>
                <p>{meja.jumlahHadir} orang check-in</p>
                {!sedangJalan && <p>Menunggu Host memulai Meja.</p>}
              </div>
            </section>
          )}
        </aside>

        <section className={`retro-panel ${styles.segmentList}`} aria-labelledby="judul-urutan-segmen">
          <h2 id="judul-urutan-segmen" className="panel-title">Urutan segmen</h2>
          <ol className={styles.segments}>
            {segmen.map((s) => (
              <li key={s.id} data-status={s.status}>
                <span aria-hidden="true">{String(s.urutan).padStart(2, "0")}</span>
                <div>
                  <strong>{labelAktivitas[s.aktivitas]}</strong>
                  {s.topik && <small>{s.topik}</small>}
                  <small>{labelStatusSegmen[s.status]}</small>
                </div>
                <span>{s.durasiRencanaMenit} mnt</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

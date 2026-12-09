"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { memakaiPenampil } from "@/contracts/challenge";
import { detikPeserta, detikSegmen, formatTimer, segmenBerikutnya, segmenMolor } from "@/contracts/clock";
import type { AksiJamMeja } from "@/contracts/enums";
import { CheckinRespons, JamRespons, LewatiSegmenRespons, MejaDetail, PulangRespons, type Segmen } from "@/contracts/meja";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import { formatJamMeja, labelAktivitas } from "../../_meja/jadwal-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { EditSegmen } from "../../grup/_ui/buka-meja-pilihan";
import styles from "../../_meja/rundown-meja.module.css";

type Layar = "utama" | "tambah" | "lewati" | "selesai" | "batal" | "pulang";
const judulLayar = { tambah: "Tambah segmen di akhir", lewati: "Lewati segmen", selesai: "Selesaikan Meja", batal: "Batalkan Meja?", pulang: "Akhiri kehadiran?" };
const labelStatusSegmen: Record<Segmen["status"], string> = { menunggu: "Menunggu", berjalan: "Sedang berjalan", selesai: "Selesai", dilewati: "Dilewati" };

type Props = {
  meja: MejaDetail;
  accessToken: string;
  selisih: number;
  onBack: () => void;
  onQr: () => void;
  onPenampil: (segmenId: string) => void;
  onJam: (hasil: JamRespons) => void;
  onCheckin: (hasil: CheckinRespons) => void;
  onSegmen: (segmen: Segmen[]) => void;
  onPulang: (hasil: PulangRespons) => void;
  onBatal: (meja: MejaDetail) => void;
};

function RingkasanSegmen({ label, segmen, realita }: { label: string; segmen?: Segmen; realita?: number | null }) {
  return (
    <div className={styles.segmentCard}>
      <h2>{label}</h2>
      <strong>{segmen ? labelAktivitas[segmen.aktivitas] : "Belum ada"}</strong>
      {segmen && <p>{realita != null ? `${formatTimer(realita)} / ` : ""}Rencana {segmen.durasiRencanaMenit} menit</p>}
    </div>
  );
}

// Rundown Meja sungguhan: Host menjalankan jam & segmen lewat API, peserta melihat jam dan waktunya (dihitung clock.ts)
export function RundownLive({ meja, accessToken, selisih, onBack, onQr, onPenampil, onJam, onCheckin, onSegmen, onPulang, onBatal }: Props) {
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
  const labelPengelola = meja.saya.isHost ? "Pemandu" : "pendamping pemandu";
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
  const pulang = () => kirim(`/api/meja/${meja.id}/leave`, PulangRespons, {}, onPulang);
  const checkin = () => kirim(`/api/meja/${meja.id}/checkin`, CheckinRespons, { mode: "mandiri" }, onCheckin);

  // Alasan kosong tidak dikirim, server menyimpannya sebagai null
  function batal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mengirim) return;
    const alasan = String(new FormData(event.currentTarget).get("alasan") ?? "").trim();
    void kirim(`/api/meja/${meja.id}/cancel`, MejaDetail, alasan ? { alasan } : {}, onBatal);
  }

  const sudahPulang = !host && Boolean(meja.saya.pulangAt);
  if (berakhir || sudahPulang) {
    const dibatalkan = status === "dibatalkan";
    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={onBack}>Kembali ke Meja</TombolNavigasi>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{dibatalkan ? "Meja dibatalkan" : berakhir ? "Meja selesai" : "Anda telah mengakhiri kehadiran"}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${dibatalkan ? styles.cancelCard : styles.doneCard}`}>
          <h2 className="panel-title">{dibatalkan ? "Status Meja" : berakhir ? "Ringkasan sesi" : "Akhir kehadiran peserta"}</h2>
          <div className={styles.body}>
            {dibatalkan ? <p>{meja.alasanBatal ?? "Sesi belajar ini dibatalkan."}</p> : meja.saya.checkinAt ? (
              <>
                <p className={styles.bigNumber}>{formatTimer(meja.saya.durasiDetik ?? waktuku)}</p>
                <p>Waktu belajar Anda tersimpan di statistik.</p>
                {!berakhir && <p>Meja masih berjalan untuk peserta lain.</p>}
              </>
            ) : <p>Kehadiran Anda di Meja ini belum dikonfirmasi.</p>}
            {berakhir && (host || meja.saya.sudahGabung) && (
              <Link className={styles.primary} href={`/meja/${meja.id}/review`}>Lihat Ulasan Meja</Link>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (!host && !meja.saya.checkinAt) {
    return (
      <div className={styles.page}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>Susunan kegiatan Meja</h1>
        <p>Konfirmasikan kehadiran untuk mengikuti sesi ini.</p>
        <TombolNavigasi onClick={onBack}>Kembali ke detail Meja</TombolNavigasi>
      </div>
    );
  }

  if (layar !== "utama" && (host || layar === "pulang")) {
    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={() => tampilkan("utama")}>Kembali ke susunan kegiatan</TombolNavigasi>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{judulLayar[layar]}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${styles.actionPanel}`} aria-label={judulLayar[layar]}>
          <h2 className="panel-title">{layar === "pulang" ? "Kehadiran Anda" : `Kontrol ${labelPengelola}`}</h2>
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
              <p>Jam Meja berhenti dan waktu belajar semua peserta yang telah mengonfirmasi kehadiran disimpan ke statistik.</p>
              <button type="button" className={styles.primary} disabled={mengirim} onClick={() => void jamAksi("selesai")}>
                {mengirim ? "Menyimpan…" : "Selesaikan Meja sekarang"}
              </button>
            </div>
          )}
          {layar === "batal" && meja.saya.isHost && (
            <form className={styles.body} onSubmit={batal}>
              <p>Meja akan berpindah ke riwayat dengan status Dibatalkan. Semua peserta yang telah bergabung akan menerima pemberitahuan.</p>
              <label className={styles.field}>Alasan pembatalan (opsional)
                <textarea name="alasan" rows={3} maxLength={200} />
              </label>
              <button type="submit" className={styles.primary} disabled={mengirim}>{mengirim ? "Membatalkan…" : "Batalkan Meja"}</button>
            </form>
          )}
          {layar === "pulang" && meja.saya.checkinAt && !meja.saya.pulangAt && (
            <div className={styles.body}>
              <p className={styles.bigNumber}>{formatTimer(waktuku)}</p>
              <p>Waktu belajar berhenti dicatat saat Anda keluar dari Meja dan tersimpan di statistik.</p>
              <button type="button" className={styles.primary} disabled={mengirim} onClick={() => void pulang()}>
                {mengirim ? "Menyimpan…" : "Akhiri kehadiran dan simpan waktu belajar"}
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>Kembali ke Meja</TombolNavigasi>
      <header className={styles.header}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{sedangJalan ? "Meja Berlangsung" : meja.topik}</h1>
        <p className={styles.subtitle}>{sedangJalan && `${meja.topik} · `}{host ? labelPengelola : "Peserta"} · {lokasi}</p>
      </header>

      <div className={styles.columns}>
        <section className={`${styles.stack} ${styles.main}`} aria-label="Susunan kegiatan Meja">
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
              {aktif?.status === "berjalan" && aktif.jumlahKonten > 0 && (memakaiPenampil(aktif.aktivitas) || aktif.aktivitas === "flashcard" || aktif.aktivitas === "quiz")
                && (host || meja.saya.checkinAt) && (
                  <button type="button" className={styles.primary} onClick={() => onPenampil(aktif.id)}>
                    {memakaiPenampil(aktif.aktivitas) ? "Buka penampil" : "Buka"} {labelAktivitas[aktif.aktivitas]}
                  </button>
              )}
            </div>
          </section>
        </section>

        <aside className={`${styles.side} ${styles.stack}`}>
          {host && (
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
                  {status === "terjadwal" && meja.saya.isHost && <button type="button" className={styles.secondary} onClick={() => tampilkan("batal")}>Batalkan Meja</button>}
                </div>
                <button type="button" className={styles.secondary} onClick={() => tampilkan("tambah")}>+ Segmen di akhir</button>
                {menunggu.length > (status === "terjadwal" ? 1 : 0) && (
                  <button type="button" className={styles.secondary} onClick={() => tampilkan("lewati")}>Lewati segmen</button>
                )}
                <button type="button" className={styles.attendance} onClick={onQr}>
                  <strong>QR kedatangan</strong><span>{meja.jumlahHadir} peserta sudah mengonfirmasi kehadiran</span>
                </button>
              </div>
            </section>
          )}
          {(!host || sedangJalan) && (
            <section className="retro-panel" aria-labelledby="judul-kehadiran-peserta">
              <h2 id="judul-kehadiran-peserta" className="panel-title">Kehadiran Anda</h2>
              <div className={styles.body}>
                {meja.saya.pulangAt ? (
                  <p className={styles.feedback}>Waktu belajar Anda {formatTimer(meja.saya.durasiDetik ?? 0)} tersimpan di statistik.</p>
                ) : meja.saya.checkinAt ? (
                  <>
                    <div className={styles.feedback}>
                      <strong role="timer" aria-label="Waktu belajar Anda">Waktu belajar Anda {formatTimer(waktuku)}</strong>
                      <p>Kehadiran dikonfirmasi pukul {formatJamMeja.format(new Date(meja.saya.checkinAt))} WIB</p>
                    </div>
                    {sedangJalan ? <button type="button" className={styles.secondary} onClick={() => tampilkan("pulang")}>Akhiri kehadiran</button> : <p>Menunggu pemandu memulai Meja.</p>}
                  </>
                ) : (
                  <button type="button" className={styles.secondary} disabled={mengirim} onClick={() => void checkin()}>Konfirmasi kehadiran</button>
                )}
                {!host && <p>{meja.jumlahHadir} peserta sudah mengonfirmasi kehadiran</p>}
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
                <span>{s.durasiRencanaMenit} menit</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MejaDetail } from "@/contracts/meja";
import { formatJamMeja as jam, labelAktivitas } from "../../_meja/jadwal-meja";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { bisaKelolaMeja, checkinMejaContoh, gabungMejaContoh, mejaBerakhir } from "../../_meja/jalankan-meja";
import { QrHostPreview, ScannerQrPreview } from "../../_meja/qr-preview";
import { RundownMejaPreview } from "../../_meja/rundown-meja-preview";
import styles from "./meja.module.css";

const labelStatus: Record<MejaDetail["status"], string> = {
  terjadwal: "Terjadwal",
  berlangsung: "Berlangsung",
  jeda: "Sedang jeda",
  istirahat: "Istirahat",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

const tanggal = new Intl.DateTimeFormat("id-ID", {
  weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta",
});
export function MejaTerbitPreview({ id }: { id: string }) {
  const { mejaTerbit } = useMejaPreview();
  const meja = mejaTerbit.find((item) => item.detail.id === id);
  if (meja) return <MejaPreview key={id} meja={meja.detail} bisaCheckin={meja.hariIni} />;

  return (
    <div className={styles.page}>
      <h1 className="page-title">Meja tidak ditemukan</h1>
      <Link className={styles.back} href="/peta">← Kembali ke Peta</Link>
    </div>
  );
}

export function MejaPreview({ meja: mejaAwal, bisaCheckin }: { meja: MejaDetail; bisaCheckin: boolean }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const sesi = semuaMeja.find((item) => item.detail.id === mejaAwal.id);
  const meja = sesi?.detail ?? mejaAwal;
  const gabung = meja.saya.sudahGabung;
  const hadir = Boolean(meja.saya.checkinAt);
  const berakhir = mejaBerakhir(meja.status);
  const sedangJalan = !berakhir && meja.status !== "terjadwal";
  const bolehCheckin = bisaCheckin || sedangJalan;
  const [layar, setLayar] = useState<"detail" | "scan" | "qr-host" | "rundown">("detail");
  const judulDetail = useRef<HTMLHeadingElement>(null);
  const pernahBukaQr = useRef(false);
  const kelolaKehadiran = bisaKelolaMeja(meja);
  const lokasiPersis = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat : null;
  const privat = meja.grup.visibilitas === "privat";
  const bisaGabung = Boolean(lokasiPersis) && (!privat || meja.keanggotaan.isAnggota);


  useEffect(() => {
    if (layar !== "detail") {
      pernahBukaQr.current = true;
    } else if (pernahBukaQr.current) {
      judulDetail.current?.focus();
    }
  }, [layar]);

  if (layar === "qr-host" && kelolaKehadiran) {
    return <QrHostPreview topik={meja.topik} onBack={() => setLayar("detail")} />;
  }

  if (layar === "rundown") {
    return <RundownMejaPreview id={meja.id} onBack={() => setLayar("detail")} />;
  }

  if (layar === "scan" && !berakhir) {
    return <ScannerQrPreview
      topik={meja.topik}
      onBack={() => setLayar("detail")}
      onSuccess={() => {
        const now = new Date();
        ubahMeja(meja.id, (current) => checkinMejaContoh(current, now));
        setLayar("detail");
      }}
    />;
  }

  return (
    <div className={styles.page}>
      <Link className={styles.back} href="/peta">← Kembali ke Peta</Link>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{meja.grup.nama}</p>
        <h1 className="page-title" ref={judulDetail} tabIndex={-1}>{meja.topik}</h1>
        <div className={styles.tags}>
          <span>{meja.mapel}</span>
          <span className={privat ? styles.tagPrivate : styles.tagPublic}>{privat ? "Privat" : "Publik"}</span>
          <span>{labelStatus[meja.status]}</span>
        </div>
        <p>Host {meja.host.nama}{meja.cohost && ` · Co-host ${meja.cohost.nama}`} · {meja.jumlahGabung} bergabung · {meja.jumlahHadir} hadir</p>
      </header>

      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-lokasi">
            <h2 id="judul-lokasi" className="panel-title">Lokasi Meja</h2>
            <div className={styles.panelBody}>
              {lokasiPersis ? (
                <>
                  <p className={styles.place}>{lokasiPersis.nama}</p>
                  <p>{lokasiPersis.alamat}</p>
                  <p>{tanggal.format(new Date(meja.mulaiRencana))} · {jam.format(new Date(meja.mulaiRencana))}–{jam.format(new Date(meja.selesaiRencana))} WIB</p>
                  {(meja.patokanTeks || meja.patokanFotoUrl) && (
                    <div className={styles.patokan}>
                      <strong>Patokan</strong>
                      {meja.patokanTeks && <p>{meja.patokanTeks}</p>}
                      {meja.patokanFotoUrl && (
                        <Image unoptimized width={640} height={400} src={meja.patokanFotoUrl} alt="Foto patokan Meja" />
                      )}
                    </div>
                  )}
                  {meja.suasana && <p>Suasana · {meja.suasana}</p>}
                </>
              ) : (
                <>
                  <p className={styles.place}>{meja.lokasi.tingkat === "area" && meja.lokasi.area.label}</p>
                  <p>Alamat dan patokan tersedia untuk anggota Grup.</p>
                </>
              )}
            </div>
          </section>

          {lokasiPersis && meja.segmen.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-rundown">
              <h2 id="judul-rundown" className="panel-title">Rundown</h2>
              <ol className={styles.rundown}>
                {meja.segmen.map((segmen) => (
                  <li key={segmen.id} data-istirahat={segmen.aktivitas === "istirahat"}>
                    <time dateTime={segmen.mulaiRencana}>{jam.format(new Date(segmen.mulaiRencana))}</time>
                    <div>
                      <strong>{labelAktivitas[segmen.aktivitas]}</strong>
                      {segmen.catatan && <p>{segmen.catatan}</p>}
                    </div>
                    <span>{segmen.durasiRencanaMenit} mnt</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {meja.materi.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-materi-meja">
              <h2 id="judul-materi-meja" className="panel-title">Materi Meja</h2>
              <ul className={styles.panelBody}>
                {meja.materi.map((item) => (
                  <li key={item.id}>
                    {item.url || item.fileUrl ? (
                      <a href={item.url ?? item.fileUrl ?? undefined} className={styles.materialLink} target="_blank" rel="noreferrer">{item.judul}</a>
                    ) : item.judul}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <section className="retro-panel" aria-labelledby="judul-kehadiran">
          <h2 id="judul-kehadiran" className="panel-title">Kehadiran</h2>
          <div className={styles.panelBody}>
            {berakhir ? (
              <>
                <p className={styles.feedback}>{meja.status === "dibatalkan" ? sesi?.alasanBatal || "Meja ini dibatalkan." : "Sesi Meja sudah selesai."}</p>
                {bisaGabung && <Link className={styles.primary} href={`/meja/${meja.id}/review`}>Lihat Review Meja</Link>}
              </>
            ) : kelolaKehadiran ? (
              <>
                <p className={styles.feedback}>Kamu adalah {meja.saya.isHost ? "Host" : "co-host"} Meja ini.</p>
                <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>Buka rundown Host</button>
                <button type="button" className={styles.secondary} onClick={() => setLayar("qr-host")}>QR kedatangan</button>
              </>
            ) : bisaGabung ? (
              hadir ? (
                <>
                  <p className={styles.feedback} role="status">
                    {meja.saya.pulangAt ? "Kamu sudah pulang duluan." : <><strong>Check-in berhasil.</strong> Kehadiranmu tercatat di Meja ini.</>}
                  </p>
                  {sedangJalan && <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>
                    {meja.saya.pulangAt ? "Lihat catatan waktuku" : "Ikuti rundown"}
                  </button>}
                </>
              ) : gabung ? (
                <>
                  <p className={styles.feedback} role="status"><strong>Kamu sudah gabung.</strong> {bolehCheckin ? "Scan QR dari Host saat tiba." : "Check-in tersedia pada hari Meja."}</p>
                  <div className={styles.actions}>
                    {bolehCheckin && <button type="button" className={styles.primary} onClick={() => setLayar("scan")}>Check-in QR</button>}
                    <button type="button" className={styles.secondary} onClick={() => ubahMeja(meja.id, (current) => gabungMejaContoh(current, false))}>Batal gabung</button>
                  </div>
                </>
              ) : (
                <>
                  <p>{meja.keanggotaan.isAnggota ? "Gabung untuk ikut sesi dan check-in saat tiba." : "Gabung Meja ini sekaligus menjadi anggota Grup publiknya."}</p>
                  <button type="button" className={styles.primary} onClick={() => ubahMeja(meja.id, (current) => gabungMejaContoh(current, true))}>Gabung Meja</button>
                </>
              )
            ) : (
              <>
                <p>Keanggotaan Grup diperlukan untuk ikut Meja privat ini.</p>
                <Link className={styles.primary} href="/grup">Lihat daftar Grup</Link>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

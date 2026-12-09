"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { MejaDetail } from "@/contracts/meja";
import { ChallengeEditor } from "../../_meja/challenge-editor";
import { formatJamMeja as jam, labelAktivitas } from "../../_meja/jadwal-meja";
import { lokasiUntukPengunjung, type MejaDetailPreview } from "../../_meja/meja-contoh";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { bisaKelolaMeja, checkinMejaContoh, gabungMejaContoh, jumlahHadirPratinjau, mejaBerakhir } from "../../_meja/jalankan-meja";
import { QrHostPreview, ScannerQrPreview } from "../../_meja/qr-preview";
import { RundownMejaPreview } from "../../_meja/rundown-meja-preview";
import { StatusKontenChallenge } from "../../_meja/status-konten-challenge";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { formatPembekuan, mejaDiblokir, pembekuanSaya, useGrupPreview } from "../../grup/_ui/grup-preview-store";
import { BlokirAkun, LaporkanTarget } from "../../grup/_ui/moderasi-actions";
import { MateriPreview, tipeMateri } from "../../grup/_ui/materi-preview";
import { EditMejaForm } from "../../grup/_ui/buka-meja-form";
import { MejaLive } from "./meja-live";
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
  // Bukan Meja dari pratinjau: ambil data sungguhan dari API
  return <MejaLive key={id} id={id} />;
}

export function MejaPreview({ meja: mejaAwal, bisaCheckin }: { meja: MejaDetailPreview; bisaCheckin: boolean }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const { groups, diblokir, gabungGrup } = useGrupPreview();
  const waktu = useWaktuMeja();
  const sesi = semuaMeja.find((item) => item.detail.id === mejaAwal.id);
  const meja = sesi?.detail ?? mejaAwal;
  const jumlahHadir = sesi ? jumlahHadirPratinjau(sesi) : meja.jumlahHadir;
  const gabung = meja.saya.sudahGabung;
  const hadir = Boolean(meja.saya.checkinAt);
  const berakhir = mejaBerakhir(meja.status);
  const sedangJalan = !berakhir && meja.status !== "terjadwal";
  const bolehCheckin = (sesi?.hariIni ?? bisaCheckin) || sedangJalan;
  const [layar, setLayar] = useState<"detail" | "scan" | "qr-host" | "rundown" | "edit">("detail");
  const [disimpan, setDisimpan] = useState(false);
  const [segmenEditor, setSegmenEditor] = useState<string | null>(null);
  const [materiId, setMateriId] = useState<string | null>(null);
  const judulDetail = useRef<HTMLHeadingElement>(null);
  const pernahBukaQr = useRef(false);
  const kelolaKehadiran = bisaKelolaMeja(meja);
  const privat = meja.grup.visibilitas === "privat";
  const grup = groups.find(item => item.detail.id === meja.grup.id);
  const anggota = grup?.detail.saya.isAnggota ?? meja.keanggotaan.isAnggota;
  const materi = anggota
    ? grup?.rak.filter(item => meja.materi.some(lampiran => lampiran.id === item.id)) ?? meja.materi
    : [];
  const materiDibuka = materi.find(item => item.id === materiId);
  const lokasi = privat && !anggota ? lokasiUntukPengunjung(meja.lokasi) : meja.lokasi;
  const lokasiPersis = lokasi.tingkat === "persis" ? lokasi.tempat : null;
  const dibekukanSampai = pembekuanSaya(grup, waktu, meja.keanggotaan.dibekukanSampai);
  const bisaGabung = Boolean(lokasiPersis) && (!privat || anggota);
  const bisaEdit = Boolean(sesi && kelolaKehadiran && lokasiPersis && meja.status === "terjadwal");


  useEffect(() => {
    if (layar !== "detail") {
      pernahBukaQr.current = true;
    } else if (pernahBukaQr.current) {
      judulDetail.current?.focus();
    }
  }, [layar]);

  if (mejaDiblokir(meja, diblokir)) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Meja tidak ditemukan</h1>
        <TombolNavigasi href="/peta">Kembali ke Peta</TombolNavigasi>
      </div>
    );
  }

  if (materiDibuka) {
    return (
      <div className={styles.page}>
        <MateriPreview materi={materiDibuka} kembali="Kembali ke detail Meja" onBack={() => {
          setMateriId(null);
          requestAnimationFrame(() => judulDetail.current?.focus());
        }} />
      </div>
    );
  }

  if (segmenEditor && kelolaKehadiran) {
    return <ChallengeEditor key={segmenEditor} mejaId={meja.id} segmenId={segmenEditor} onBack={() => setSegmenEditor(null)} />;
  }

  if (layar === "edit" && sesi && bisaEdit) {
    return <EditMejaForm meja={sesi} onBack={() => setLayar("detail")} onSimpan={() => {
      setDisimpan(true);
      setLayar("detail");
    }} />;
  }

  if (layar === "qr-host" && kelolaKehadiran) {
    return <QrHostPreview mejaId={meja.id} topik={meja.topik} onBack={() => setLayar("detail")} />;
  }

  if (layar === "rundown") {
    return <RundownMejaPreview id={meja.id} onBack={() => setLayar("detail")} />;
  }

  if (layar === "scan" && !berakhir && !dibekukanSampai) {
    return <ScannerQrPreview
      topik={meja.topik}
      onBack={() => setLayar("detail")}
      onSuccess={() => {
        const now = new Date();
        if (pembekuanSaya(grup, now.getTime(), meja.keanggotaan.dibekukanSampai)) return;
        ubahMeja(meja.id, (current) => checkinMejaContoh(current, now));
        setLayar("detail");
      }}
    />;
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi href="/peta">Kembali ke Peta</TombolNavigasi>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{meja.grup.nama}</p>
        <h1 className="page-title" ref={judulDetail} tabIndex={-1}>{meja.topik}</h1>
        <div className={styles.tags}>
          <span>{meja.mapel}</span>
          <span className={privat ? styles.tagPrivate : styles.tagPublic}>{privat ? "Privat" : "Publik"}</span>
          <span>{labelStatus[meja.status]}</span>
        </div>
        <p>Pemandu {meja.host.nama}{meja.cohost && ` · Pendamping pemandu ${meja.cohost.nama}`} · {meja.jumlahGabung} bergabung · {jumlahHadir} hadir</p>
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
                  <p className={styles.place}>{lokasi.tingkat === "area" && lokasi.area.label}</p>
                  <p>Alamat dan patokan tersedia untuk anggota Grup.</p>
                </>
              )}
            </div>
          </section>

          {lokasiPersis && meja.segmen.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-rundown">
              <h2 id="judul-rundown" className="panel-title">Susunan kegiatan</h2>
              <ol className={styles.rundown}>
                {meja.segmen.map((segmen) => (
                  <li key={segmen.id} data-istirahat={segmen.aktivitas === "istirahat"}>
                    <time dateTime={segmen.mulaiRencana}>{jam.format(new Date(segmen.mulaiRencana))}</time>
                    <div>
                      <strong>{labelAktivitas[segmen.aktivitas]}</strong>
                      {segmen.topik && <p>{segmen.topik}</p>}
                      {segmen.catatan && <p>{segmen.catatan}</p>}
                      {sesi && kelolaKehadiran && (
                        <StatusKontenChallenge meja={meja} segmen={segmen} waktu={waktu} onOpen={() => setSegmenEditor(segmen.id)} />
                      )}
                    </div>
                    <span>{segmen.durasiRencanaMenit} menit</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
          {materi.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-materi-meja">
              <h2 id="judul-materi-meja" className="panel-title">Materi Meja</h2>
              <ul className={`${styles.panelBody} ${styles.materiList}`}>
                {materi.map((item) => (
                  <li key={item.id}>
                    <button type="button" className={styles.materiLink} onClick={() => setMateriId(item.id)}>
                      <strong>{item.judul}</strong>
                      <small>{tipeMateri(item)}</small>
                    </button>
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
                {bisaGabung && <Link className={styles.primary} href={`/meja/${meja.id}/review`}>Lihat Ulasan Meja</Link>}
              </>
            ) : dibekukanSampai ? (
              <p className={styles.feedback} role="status">Anda dibekukan di Grup ini sampai {formatPembekuan.format(new Date(dibekukanSampai))} WIB. Anda dapat bergabung dan mengonfirmasi kehadiran setelah pembekuan berakhir.</p>
            ) : kelolaKehadiran ? (
              <>
                <p className={styles.feedback}>Anda adalah {meja.saya.isHost ? "Pemandu" : "pendamping pemandu"} Meja ini.</p>
                {disimpan && <p className={styles.feedback} role="status">Perubahan Meja disimpan.</p>}
                {bisaEdit && <button type="button" className={styles.secondary} onClick={() => { setDisimpan(false); setLayar("edit"); }}>Ubah Meja</button>}
                <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>Buka susunan kegiatan pemandu</button>
                <button type="button" className={styles.secondary} onClick={() => setLayar("qr-host")}>QR kedatangan</button>
              </>
            ) : bisaGabung ? (
              hadir ? (
                <>
                  <p className={styles.feedback} role="status">
                    {meja.saya.pulangAt ? "Anda telah mengakhiri kehadiran." : <><strong>Kehadiran berhasil dikonfirmasi.</strong> Kehadiran Anda tercatat di Meja ini.</>}
                  </p>
                  {sedangJalan ? (
                    <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>
                      {meja.saya.pulangAt ? "Lihat waktu belajar saya" : "Masuk Meja Berlangsung"}
                    </button>
                  ) : <p>Menunggu pemandu memulai Meja.</p>}
                </>
              ) : gabung ? (
                <>
                  <p className={styles.feedback} role="status"><strong>Anda sudah bergabung.</strong> {bolehCheckin ? "Pindai kode QR dari pemandu saat tiba." : "Konfirmasi kehadiran tersedia pada hari pelaksanaan Meja."}</p>
                  <div className={styles.actions}>
                    {bolehCheckin && <button type="button" className={styles.primary} onClick={() => setLayar("scan")}>Konfirmasi kehadiran</button>}
                    <button type="button" className={styles.secondary} onClick={() => ubahMeja(meja.id, (current) => gabungMejaContoh(current, false))}>Batalkan keikutsertaan</button>
                  </div>
                </>
              ) : (
                <>
                  <p>{anggota ? "Bergabunglah untuk mengikuti sesi dan mengonfirmasi kehadiran saat tiba." : "Bergabung dengan Meja ini juga mendaftarkan Anda sebagai anggota Grup publik tersebut."}</p>
                  <button type="button" className={styles.primary} onClick={() => {
                    if (pembekuanSaya(grup, Date.now(), meja.keanggotaan.dibekukanSampai)) return;
                    ubahMeja(meja.id, current => gabungMejaContoh(current, true));
                    if (!privat && !anggota) gabungGrup(meja.grup.id);
                  }}>Bergabung dengan Meja</button>
                </>
              )
            ) : (
              <>
                <p>Keanggotaan Grup diperlukan untuk ikut Meja privat ini.</p>
                <TombolNavigasi href="/grup">Lihat daftar Grup</TombolNavigasi>
              </>
            )}
          </div>
        </section>
      </div>
      {!meja.saya.isHost && (
        <section className="retro-panel" aria-labelledby="judul-moderasi-meja">
          <h2 id="judul-moderasi-meja" className="panel-title">Keamanan</h2>
          <div className={styles.panelBody}>
            <BlokirAkun profil={meja.host} />
            <LaporkanTarget grupId={meja.grup.id} target={{
              targetJenis: "meja", targetId: meja.id, targetLabel: meja.topik, penanggungJawab: meja.host,
            }} />
          </div>
        </section>
      )}
    </div>
  );
}

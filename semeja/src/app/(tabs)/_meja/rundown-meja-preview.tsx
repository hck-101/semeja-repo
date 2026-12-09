"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { detikMeja, detikPeserta, detikSegmen, formatTimer, segmenBerikutnya, segmenMolor } from "@/contracts/clock";
import type { AksiJamMeja } from "@/contracts/enums";
import { BatalMejaBody, ReviewBody, type Segmen } from "@/contracts/meja";
import { EditSegmen } from "../grup/_ui/buka-meja-pilihan";
import { ChallengeEditor } from "./challenge-editor";
import { jumlahItemPenampil, tampilanAwal, ubahTampilanChallenge } from "./challenge-preview-data";
import { FlashcardPreview } from "./flashcard-preview";
import { alasanKontenTerkunci, butuhTopikChallenge, formatJamMeja, labelAktivitas } from "./jadwal-meja";
import { batalkanMejaContoh, bisaKelolaMeja, jumlahHadirPratinjau, lewatiSegmenContoh, masukPesertaDemo, mejaBerakhir, pulangDuluanContoh, tambahSegmenContoh, ubahJamContoh } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import { PenampilChallenge } from "./penampil-challenge";
import { QrHostPreview } from "./qr-preview";
import { QuizMejaPreview } from "./quiz-meja-preview";
import { StatusKontenChallenge } from "./status-konten-challenge";
import { useWaktuMeja } from "./use-waktu-meja";
import styles from "./rundown-meja.module.css";

type Layar = "utama" | "tambah" | "lewati" | "selesai" | "batal" | "pulang" | "qr" | "flashcard" | "penampil";

const judulLayar = {
  tambah: "Tambah segmen di akhir",
  lewati: "Lewati segmen",
  selesai: "Selesaikan Meja",
  batal: "Batalkan Meja?",
  pulang: "Akhiri kehadiran?",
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

export function RundownMejaPreview({ id, onBack, awal = "utama", labelKembali = "Kembali ke Meja" }: {
  id: string;
  onBack: () => void;
  awal?: "utama" | "batal";
  labelKembali?: string;
}) {
  const router = useRouter();
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const sesi = semuaMeja.find((item) => item.detail.id === id);
  const [layar, setLayar] = useState<Layar>(awal);
  const [ujiPeserta, setUjiPeserta] = useState(false);
  const [error, setError] = useState("");
  const [quizId, setQuizId] = useState<string | null>(null);
  const [segmenEditor, setSegmenEditor] = useState<string | null>(null);
  const judul = useRef<HTMLHeadingElement>(null);
  const waktu = useWaktuMeja();

  useEffect(() => {
    judul.current?.focus();
  }, [layar, ujiPeserta, sesi?.detail.status, sesi?.pesertaDemo?.pulangAt, sesi?.detail.saya.pulangAt]);

  if (!sesi) return null;

  const { detail: meja } = sesi;
  const { jam, segmen, status } = meja;
  const now = new Date(waktu || jam.serverNow);
  const bisaKelola = bisaKelolaMeja(meja);
  const host = bisaKelola && !ujiPeserta;
  const peserta = ujiPeserta ? sesi.pesertaDemo : meja.saya;
  const durasiPulang = ujiPeserta ? sesi.pesertaDemo?.durasi : sesi.durasiSaya;
  const durasiPeserta = durasiPulang ?? detikPeserta(jam, peserta?.mejaDetikSaatCheckin ?? 0, null, now);
  const jumlahHadir = jumlahHadirPratinjau(sesi);
  const sedangJalan = !mejaBerakhir(status) && status !== "terjadwal";
  const aktif = segmen.find((item) => item.id === jam.segmenAktifId);
  const kontenAktif = aktif ? sesi.konten?.[aktif.id] : undefined;
  const penampilAktif = kontenAktif && kontenAktif.aktivitas !== "flashcard" && jumlahItemPenampil(kontenAktif) > 0 ? kontenAktif : undefined;
  const berikutId = segmenBerikutnya(segmen, jam.segmenAktifId)?.id;
  const berikutnya = segmen.find((item) => item.id === berikutId);
  const terakhir = segmen.findLast((item) => item.status === "selesai");
  const menunggu = segmen.filter((item) => item.status === "menunggu");
  const realitaAktif = aktif ? detikSegmen(aktif, jam, now) ?? 0 : 0;
  const sisa = aktif ? aktif.durasiRencanaMenit * 60 - realitaAktif : 0;
  const molor = aktif ? segmenMolor(aktif, jam, now) : false;
  const lokasi = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat.nama : meja.lokasi.area.label;
  const statusTimer = status === "jeda" ? "Dijeda" : status === "istirahat" ? "Istirahat terjadwal" : status === "terjadwal" ? "Terjadwal" : "Berlangsung";
  const labelPengelola = meja.saya.isHost ? "Pemandu" : "pendamping pemandu";

  function tampilkan(next: Layar) {
    setError("");
    setLayar(next);
    window.scrollTo(0, 0);
  }

  function jamAksi(aksi: AksiJamMeja, catatan?: string) {
    const waktuAksi = new Date();
    ubahMeja(id, (current) => ubahJamContoh(current, aksi, waktuAksi, catatan));
    tampilkan("utama");
  }

  function lihatSebagaiPeserta() {
    const waktuAksi = new Date();
    ubahMeja(id, (current) => masukPesertaDemo(current, waktuAksi));
    setUjiPeserta(true);
  }

  function konfirmasiSelesai(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const catatanHost = String(new FormData(event.currentTarget).get("catatan") ?? "").trim();
    if (catatanHost && !ReviewBody.safeParse({ catatanHost }).success) {
      setError("Catatan pemandu maksimal 2.000 karakter.");
      return;
    }
    jamAksi("selesai", catatanHost);
    router.push(`/meja/${id}/review`);
  }

  function batal(alasan: string) {
    const waktuAksi = new Date();
    const notifikasiBatalId = crypto.randomUUID();
    ubahMeja(id, (current) => batalkanMejaContoh(current, alasan, waktuAksi, notifikasiBatalId));
    tampilkan("utama");
  }

  function konfirmasiBatal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const alasan = String(new FormData(event.currentTarget).get("alasan") ?? "").trim();
    const hasil = BatalMejaBody.safeParse({ alasan });
    if (hasil.success) batal(alasan || "Meja dibatalkan oleh pemandu.");
    else setError("Alasan maksimal 200 karakter.");
  }

  if (quizId) {
    return <QuizMejaPreview mejaId={id} segmenId={quizId} demo={ujiPeserta} onBack={() => setQuizId(null)} />;
  }

  if (segmenEditor && host) {
    return <ChallengeEditor key={segmenEditor} mejaId={id} segmenId={segmenEditor} onBack={() => setSegmenEditor(null)} />;
  }

  if (layar === "qr" && host && !mejaBerakhir(status)) {
    return <QrHostPreview mejaId={id} topik={meja.topik} onBack={() => tampilkan("utama")} />;
  }

  if (mejaBerakhir(status) || (!host && peserta?.pulangAt)) {
    const dibatalkan = status === "dibatalkan";
    const sudahPulang = !host && Boolean(peserta?.pulangAt);
    const judulAkhir = dibatalkan ? "Meja dibatalkan" : sudahPulang ? "Anda telah mengakhiri kehadiran" : "Meja selesai";

    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={onBack}>{labelKembali}</TombolNavigasi>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{judulAkhir}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${dibatalkan ? styles.cancelCard : styles.doneCard}`}>
          <h2 className="panel-title">{dibatalkan ? "Status Meja" : sudahPulang ? "Akhir kehadiran peserta" : "Ringkasan sesi"}</h2>
          <div className={styles.body}>
            {dibatalkan ? <p>{sesi.alasanBatal || "Sesi belajar ini dibatalkan."}</p> : (
              <>
                <p className={styles.bigNumber}>{formatTimer(host ? detikMeja(jam, now) : durasiPeserta)}</p>
                <p>{host ? "Waktu belajar Meja" : "Waktu belajar Anda tersimpan di pratinjau."}</p>
                {host && <p>{jumlahHadir} peserta sudah mengonfirmasi kehadiran</p>}
                {host && sesi.catatanHost && <p className={styles.feedback}>{sesi.catatanHost}</p>}
              </>
            )}
            {ujiPeserta && <TombolNavigasi onClick={() => { setUjiPeserta(false); tampilkan("utama"); }}>Kembali ke pemandu</TombolNavigasi>}
            {mejaBerakhir(status) && <Link className={styles.primary} href={`/meja/${id}/review`}>{dibatalkan ? "Lihat riwayat pembatalan" : "Lihat Ulasan Meja"}</Link>}
            {!mejaBerakhir(status) && sudahPulang && <p>Ulasan dapat dibuka setelah pemandu menutup Meja.</p>}
          </div>
        </section>
      </div>
    );
  }

  if (!host && !peserta?.checkinAt) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Susunan kegiatan Meja</h1>
        <p>Konfirmasikan kehadiran untuk mengikuti sesi ini.</p>
        <TombolNavigasi onClick={onBack}>Kembali ke detail Meja</TombolNavigasi>
      </div>
    );
  }

  if (layar === "flashcard" && aktif?.aktivitas === "flashcard" && kontenAktif?.aktivitas === "flashcard") {
    return <FlashcardPreview key={aktif.id} daftar={kontenAktif.kartu} topik={aktif.topik || meja.topik} onBack={() => tampilkan("utama")} />;
  }

  if (layar === "penampil" && aktif?.status === "berjalan" && penampilAktif) {
    return <PenampilChallenge key={aktif.id} konten={penampilAktif} tampilan={sesi.tampilanChallenge?.[aktif.id] ?? tampilanAwal}
      topik={aktif.topik || meja.topik} host={host} onBack={() => tampilkan("utama")}
      onPindah={(arah) => {
        if (host) ubahMeja(id, current => ubahTampilanChallenge(current, aktif.id, { tipe: "pindah", arah }));
      }}
      onBukaJawaban={(indeks) => {
        if (host) ubahMeja(id, current => ubahTampilanChallenge(current, aktif.id, { tipe: "buka_jawaban", indeks }));
      }}
      simulasi={bisaKelola ? {
        label: host ? "Lihat sebagai peserta" : `Kembali ke ${labelPengelola}`,
        arah: host ? "maju" : "mundur",
        onClick: host ? lihatSebagaiPeserta : () => setUjiPeserta(false),
      } : undefined}
    />;
  }

  if (layar !== "utama" && layar !== "qr" && layar !== "flashcard" && layar !== "penampil") {
    return (
      <div className={styles.page}>
        <TombolNavigasi onClick={() => tampilkan("utama")}>Kembali ke susunan kegiatan</TombolNavigasi>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{judulLayar[layar]}</h1>
        <p className={styles.subtitle}>{meja.topik} · {lokasi}</p>
        <section className={`retro-panel ${styles.actionPanel}`} aria-label={judulLayar[layar]}>
          <h2 className="panel-title">{layar === "pulang" ? "Kehadiran peserta" : "Kontrol pemandu"}</h2>
          {layar === "tambah" && host && (
            <EditSegmen kontenTerkunci={Boolean(alasanKontenTerkunci(meja, "menunggu", waktu))} onSimpan={(input) => {
              const segmenId = crypto.randomUUID();
              ubahMeja(id, (current) => tambahSegmenContoh(current, input, segmenId));
              tampilkan("utama");
            }} />
          )}
          {layar === "lewati" && host && (
            <div className={styles.body}>
              <p>Pilih segmen yang ingin dilewati.</p>
              <ul className={styles.upcoming}>
                {menunggu.map((item) => (
                  <li key={item.id}>
                    <span><strong>{labelAktivitas[item.aktivitas]}</strong><small>{item.durasiRencanaMenit} menit</small></span>
                    <button type="button" className={styles.secondary} aria-label={`Lewati ${labelAktivitas[item.aktivitas]} segmen ${item.urutan}`} onClick={() => {
                      ubahMeja(id, (current) => lewatiSegmenContoh(current, item.id));
                      tampilkan("utama");
                    }}>Lewati</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {layar === "selesai" && host && (
            <form className={styles.body} onSubmit={konfirmasiSelesai}>
              <label className={styles.field}>Catatan pemandu (opsional)
                <textarea name="catatan" rows={4} maxLength={2000} />
              </label>
              {error && <p role="alert">{error}</p>}
              <button type="submit" className={styles.primary}>Simpan dan lihat Ulasan</button>
            </form>
          )}
          {layar === "batal" && host && (
            <form className={styles.body} onSubmit={konfirmasiBatal}>
              <p>Meja akan berpindah ke riwayat dengan status Dibatalkan.</p>
              <label className={styles.field}>Alasan pembatalan (opsional)
                <textarea name="alasan" rows={3} maxLength={200} />
              </label>
              {error && <p role="alert">{error}</p>}
              <button type="submit" className={styles.primary}>Batalkan Meja</button>
              {meja.jumlahHadir === 0 && (
                <button type="button" className={styles.secondary} onClick={() => batal("Tidak ada peserta yang mengonfirmasi kehadiran dalam 30 menit.")}>Simulasikan 30 menit tanpa konfirmasi kehadiran</button>
              )}
            </form>
          )}
          {layar === "pulang" && peserta?.checkinAt && !peserta.pulangAt && (
            <div className={styles.body}>
              <p className={styles.bigNumber}>{formatTimer(durasiPeserta)}</p>
              <p>Waktu belajar berhenti dicatat saat Anda keluar dari Meja.</p>
              <button type="button" className={styles.primary} onClick={() => {
                const waktuAksi = new Date();
                ubahMeja(id, (current) => pulangDuluanContoh(current, ujiPeserta, waktuAksi));
                tampilkan("utama");
              }}>Akhiri kehadiran dan simpan waktu belajar</button>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack}>{labelKembali}</TombolNavigasi>
      <header className={styles.header}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{sedangJalan ? "Meja Berlangsung" : meja.topik}</h1>
        <p className={styles.subtitle}>
          {sedangJalan && `${meja.topik} · `}{host ? labelPengelola : ujiPeserta ? "Peserta simulasi" : "Peserta"} · {lokasi}
        </p>
        {ujiPeserta && <TombolNavigasi onClick={() => setUjiPeserta(false)}>Kembali ke {labelPengelola}</TombolNavigasi>}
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
              {aktif?.catatan && <p>{aktif.catatan}</p>}
            </div>
          </section>

        </section>

        <aside className={`${styles.side} ${styles.stack}`}>
          {aktif && butuhTopikChallenge(aktif.aktivitas) && (
            <section className="retro-panel" aria-labelledby="judul-challenge-aktif">
              <h2 className="panel-title" id="judul-challenge-aktif">{labelAktivitas[aktif.aktivitas]} berlangsung</h2>
              <div className={styles.body}>
                {aktif.topik && <p><strong>{aktif.topik}</strong></p>}
                {aktif.jumlahKonten === 0 && <p>Belum ada konten. Segmen berjalan sebagai timer biasa.</p>}
                {penampilAktif && (
                  <button type="button" className={styles.primary} onClick={() => tampilkan("penampil")}>Buka penampil {labelAktivitas[penampilAktif.aktivitas]}</button>
                )}
                {kontenAktif?.aktivitas === "flashcard" && <button type="button" className={styles.primary} onClick={() => tampilkan("flashcard")}>Buka Flashcard</button>}
                {aktif.aktivitas === "quiz" && aktif.jumlahKonten > 0 && (
                  <button type="button" className={styles.primary} onClick={() => setQuizId(aktif.id)}>Buka Kuis</button>
                )}
              </div>
            </section>
          )}
          {host && (
            <section className="retro-panel" aria-labelledby="judul-kontrol-host">
              <h2 id="judul-kontrol-host" className="panel-title">Kontrol {labelPengelola}</h2>
              <div className={styles.body}>
                {status === "terjadwal" ? (
                  <button type="button" className={styles.primary} disabled={!berikutnya} onClick={() => jamAksi("mulai")}>Mulai Meja</button>
              ) : status === "jeda" ? (
                  <button type="button" className={styles.primary} onClick={() => jamAksi("lanjut")}>Lanjutkan segmen</button>
              ) : berikutnya ? (
                  <button type="button" className={styles.primary} onClick={() => jamAksi("berikutnya")}>Lanjut ke {labelAktivitas[berikutnya.aktivitas]}</button>
              ) : (
                  <button type="button" className={styles.primary} onClick={() => tampilkan("selesai")}>Selesaikan Meja</button>
              )}
                <div className={styles.controls}>
                  {status === "berlangsung" && <button type="button" className={styles.secondary} onClick={() => jamAksi("jeda")}>Jeda segmen</button>}
                  {sedangJalan && (berikutnya || status === "jeda") && <button type="button" className={styles.secondary} onClick={() => tampilkan("selesai")}>Selesaikan Meja</button>}
                  {status === "terjadwal" && meja.saya.isHost && <button type="button" className={styles.secondary} onClick={() => tampilkan("batal")}>Batalkan Meja</button>}
                </div>
                <button type="button" className={styles.secondary} onClick={() => tampilkan("tambah")}>+ Segmen di akhir</button>
                {menunggu.length > (status === "terjadwal" ? 1 : 0) && (
                  <button type="button" className={styles.secondary} onClick={() => tampilkan("lewati")}>Lewati segmen</button>
              )}
                <button type="button" className={styles.attendance} onClick={() => tampilkan("qr")}>
                  <strong>QR kedatangan</strong><span>{jumlahHadir} peserta sudah mengonfirmasi kehadiran</span>
                </button>
                {sedangJalan && (
                  <button type="button" className={styles.secondary} onClick={() => {
                  lihatSebagaiPeserta();
                  tampilkan("utama");
                  }}>Lihat sebagai peserta</button>
              )}
              </div>
            </section>
          )}
          {(!host || peserta?.checkinAt) && (
            <section className="retro-panel" aria-labelledby="judul-kehadiran-peserta">
              <h2 id="judul-kehadiran-peserta" className="panel-title">Kehadiran peserta</h2>
              <div className={styles.body}>
                <div className={styles.feedback}>
                  <strong>Waktu belajar Anda {formatTimer(durasiPeserta)}</strong>
                  {peserta?.checkinAt && <p>Kehadiran dikonfirmasi pukul {formatJamMeja.format(new Date(peserta.checkinAt))} WIB</p>}
                </div>
                <p>{jumlahHadir} peserta sudah mengonfirmasi kehadiran</p>
                {meja.materi.length > 0 && (
                  <details className={styles.materials}>
                    <summary>Materi Meja</summary>
                    <ul>{meja.materi.map((item) => {
                    const url = item.url ?? item.fileUrl;
                    return <li key={item.id}>{url ? <a href={url} target="_blank" rel="noreferrer">{item.judul}</a> : item.judul}</li>;
                    })}</ul>
                  </details>
              )}
                {sedangJalan && peserta?.checkinAt && !peserta.pulangAt && (
                  <button type="button" className={styles.secondary} onClick={() => tampilkan("pulang")}>Akhiri kehadiran</button>
                )}
              </div>
            </section>
          )}
        </aside>

        <section className={`retro-panel ${styles.segmentList}`} aria-labelledby="judul-urutan-segmen">
          <h2 id="judul-urutan-segmen" className="panel-title">Urutan segmen</h2>
          <ol className={styles.segments}>
            {segmen.map((item) => (
              <li key={item.id} data-status={item.status}>
                <span aria-hidden="true">{String(item.urutan).padStart(2, "0")}</span>
                <div>
                  <strong>{labelAktivitas[item.aktivitas]}</strong>
                  {item.topik && <small>{item.topik}</small>}
                  <small>{item.status === "dilewati" ? "Dilewati" : item.status === "berjalan" ? "Sedang berjalan" : item.status === "selesai" ? "Selesai" : "Menunggu"}</small>
                  {host && <StatusKontenChallenge meja={meja} segmen={item} waktu={waktu} onOpen={() => setSegmenEditor(item.id)} />}
                  {item.aktivitas === "quiz" && item.jumlahKonten > 0 && item.status !== "menunggu" && (item.status !== "berjalan" || !host) && (
                    <TombolNavigasi onClick={() => setQuizId(item.id)} arah="maju">
                      {item.status === "berjalan" ? "Buka soal Kuis" : "Lihat hasil Kuis"}
                    </TombolNavigasi>
                  )}
                </div>
                <span>{item.durasiRencanaMenit} menit</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

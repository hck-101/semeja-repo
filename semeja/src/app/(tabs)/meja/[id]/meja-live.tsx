"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import type { ProfilRingkas } from "@/contracts/akun";
import { memakaiPenampil } from "@/contracts/challenge";
import { formatDurasi } from "@/contracts/clock";
import { Anggota, RakItemRingkas } from "@/contracts/grup";
import { type JamRespons, MejaDetail, type Segmen, type UbahMejaBody } from "@/contracts/meja";
import { dengarMeja, MejaApiError, pesanGagal, requestMeja } from "@/lib/meja-client";
import type { RencanaMejaPreview } from "../../_meja/buka-meja-contoh";
import { EditorPresentasiLive, PenampilSegmenLive } from "../../_meja/challenge-live";
import { EditorBedahDiskusiLive } from "../../_meja/editor-bedah-diskusi-live";
import { EditorFlashcardQuizLive, FlashcardLive, QuizLive } from "../../_meja/flashcard-quiz-live";
import { BlokirAkunLive, LaporkanLive } from "../../grup/_ui/moderasi-live";
import { namaItemChallenge } from "../../_meja/challenge-preview-data";
import { alasanKontenTerkunci, butuhTopikChallenge, formatJamMeja as jam, formatTanggalMeja, jadwalFormMeja, labelAktivitas } from "../../_meja/jadwal-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { useStudyPreview } from "../../_study/study-preview";
import { FormRencanaMeja } from "../../grup/_ui/buka-meja-form";
import { tipeMateri } from "../../grup/_ui/materi-preview";
import konten from "../../_meja/challenge.module.css";
import { QrHostLive, ScannerQrLive } from "./kehadiran-live";
import { PesertaLive } from "./peserta-live";
import { RundownLive } from "./rundown-live";
import styles from "./meja.module.css";

const labelStatus: Record<MejaDetail["status"], string> = {
  terjadwal: "Terjadwal",
  berlangsung: "Berlangsung",
  jeda: "Sedang jeda",
  istirahat: "Istirahat",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};
const tanggal = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" });

type Muat = { meja: MejaDetail } | { gagal: string; tidakAda: boolean } | null;
type LayarKonten = { segmenId: string; mode: "editor" | "penampil" };

const sudahBerakhir = (status: MejaDetail["status"]) => status === "selesai" || status === "dibatalkan";
const MENIT = 60_000;

// Saat pg_cron bisa menutup Meja (batal 30 menit setelah mulai, selesai 60 menit setelah selesai rencana) + jeda satu menit jadwal cron
function batasOtomatis(meja: MejaDetail): number | null {
  if (sudahBerakhir(meja.status)) return null;
  if (meja.status === "terjadwal") return Date.parse(meja.mulaiRencana) + 31 * MENIT;
  return Date.parse(meja.selesaiRencana) + 61 * MENIT;
}

// Jam + segmen baru dari POST /clock atau event `jam`
const denganJam = (meja: MejaDetail, { jam, segmen }: JamRespons): MejaDetail => ({
  ...meja,
  jam,
  segmen,
  status: jam.status,
  aktivitasSekarang: segmen.find((s) => s.id === jam.segmenAktifId)?.aktivitas ?? null,
});

// Segmen baru dari tambah/lewati; jam selesai rencana = mulai + total durasi (sama dengan server)
const denganSegmen = (meja: MejaDetail, segmen: Segmen[]): MejaDetail => ({
  ...meja,
  segmen,
  selesaiRencana: new Date(Date.parse(meja.mulaiRencana) + segmen.reduce((n, s) => n + s.durasiRencanaMenit, 0) * 60_000).toISOString(),
});

// Detail Meja dengan data sungguhan dari GET /api/meja/:id; Edit Meja lewat PATCH; rundown & kehadiran ikut realtime
export function MejaLive({ id }: { id: string }) {
  const router = useRouter();
  const { accessToken, profil } = useStudyPreview();
  const [muat, setMuat] = useState<Muat>(null);
  const [ulangan, setUlangan] = useState(0);
  const [layar, setLayar] = useState<"detail" | "edit" | "scan" | "qr-host" | "rundown">("detail");
  const [layarKonten, setLayarKonten] = useState<LayarKonten | null>(null);
  const [qrDariRundown, setQrDariRundown] = useState(false);
  const [selisih, setSelisih] = useState(0);
  const [disimpan, setDisimpan] = useState(false);
  const [aksi, setAksi] = useState<{ mengirim: boolean; gagal: string | null; pesan: string | null }>({ mengirim: false, gagal: null, pesan: null });

  const perbarui = (ubah: (meja: MejaDetail) => MejaDetail) => setMuat((m) => (m && "meja" in m ? { meja: ubah(m.meja) } : m));
  // Selisih jam server dan jam HP dicatat setiap kali data jam diterima
  const terima = (meja: MejaDetail) => {
    setMuat({ meja });
    setSelisih(Date.parse(meja.jam.serverNow) - Date.now());
  };
  const terimaJam = (hasil: JamRespons) => {
    perbarui((meja) => denganJam(meja, hasil));
    setSelisih(Date.parse(hasil.jam.serverNow) - Date.now());
    // Meja berakhir: muat ulang untuk status kehadiran saya yang ikut berubah (pulang & durasi)
    if (sudahBerakhir(hasil.jam.status)) setUlangan((n) => n + 1);
  };
  const terimaJamRef = useRef(terimaJam);
  useEffect(() => { terimaJamRef.current = terimaJam; });

  useEffect(() => dengarMeja(id, {
    jam: (e) => terimaJamRef.current(e),
    segmen: (e) => setMuat((m) => (m && "meja" in m ? { meja: denganSegmen(m.meja, e.segmen) } : m)),
    checkin: (e) => {
      setMuat((m) => (m && "meja" in m ? { meja: { ...m.meja, jumlahHadir: e.jumlahHadir } } : m));
      setUlangan((n) => n + 1);
    },
    pulang: () => setUlangan((n) => n + 1),
    // Yang dikeluarkan kembali ke detail dengan pesan; yang lain cukup memuat ulang daftar peserta
    dikeluarkan: (e) => {
      if (e.profilId === profil.id) {
        setLayar("detail");
        setLayarKonten(null);
        setAksi({ mengirim: false, gagal: null, pesan: "Anda dikeluarkan dari Meja ini oleh pemandu." });
      }
      setUlangan((n) => n + 1);
    },
    dibatalkan: () => setUlangan((n) => n + 1),
    tersambung: () => setUlangan((n) => n + 1),
  }), [id, profil.id]);

  // Selesai otomatis oleh pg_cron tidak disiarkan, jadi data dimuat ulang sendiri setelah batasnya lewat
  const batas = muat && "meja" in muat ? batasOtomatis(muat.meja) : null;
  useEffect(() => {
    if (batas === null) return;
    const tunggu = Math.max(batas - Date.now(), 0) + 5_000;
    if (tunggu > 2 ** 31 - 1) return;
    const timer = setTimeout(() => setUlangan((n) => n + 1), tunggu);
    return () => clearTimeout(timer);
  }, [batas]);

  // Kembali ke detail sambil memuat ulang diam-diam (jumlah hadir dan status saya bisa berubah)
  const keDetail = (pesan: string | null = null) => {
    setLayar("detail");
    setAksi({ mengirim: false, gagal: null, pesan });
    setUlangan((n) => n + 1);
  };

  // Host mengeluarkan peserta; pesan gagal dikembalikan ke panel peserta
  const keluarkan = async (profilId: string) => {
    try {
      terima(await requestMeja(`/api/meja/${id}/peserta/${profilId}`, MejaDetail, { token: accessToken, method: "DELETE" }));
      return null;
    } catch (e) {
      return pesanGagal(e);
    }
  };

  // Gabung (POST) atau batal gabung (DELETE); server mengembalikan MejaDetail terbaru
  const ubahGabung = async (method: "POST" | "DELETE") => {
    setAksi({ mengirim: true, gagal: null, pesan: null });
    try {
      terima(await requestMeja(`/api/meja/${id}/join`, MejaDetail, { token: accessToken, method }));
      setAksi({ mengirim: false, gagal: null, pesan: method === "POST" ? "Anda sudah bergabung dengan Meja ini." : "Keikutsertaan di Meja dibatalkan." });
    } catch (e) {
      setAksi({ mengirim: false, gagal: pesanGagal(e), pesan: null });
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    requestMeja(`/api/meja/${id}`, MejaDetail, { token: accessToken, signal: controller.signal })
      .then((meja) => {
        setMuat({ meja });
        setSelisih(Date.parse(meja.jam.serverNow) - Date.now());
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          const tidakAda = e instanceof MejaApiError && (e.code === "NOT_FOUND" || e.code === "BLOCKED");
          setMuat({ gagal: pesanGagal(e), tidakAda });
        }
      });
    return () => controller.abort();
  }, [id, accessToken, ulangan]);

  if (!muat) return <p role="status">Memuat Meja…</p>;
  if ("gagal" in muat) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">{muat.tidakAda ? "Meja tidak ditemukan" : "Meja belum dapat dimuat"}</h1>
        {!muat.tidakAda && <p role="alert">{muat.gagal}</p>}
        {!muat.tidakAda && <button type="button" className={styles.secondary} onClick={() => { setMuat(null); setUlangan((n) => n + 1); }}>Coba lagi</button>}
        <TombolNavigasi href="/peta">Kembali ke Peta</TombolNavigasi>
      </div>
    );
  }

  const { meja } = muat;
  if (layarKonten) {
    const segmen = meja.segmen.find(item => item.id === layarKonten.segmenId);
    const kembali = () => {
      setLayarKonten(null);
      setUlangan(n => n + 1);
    };
    if (segmen && layarKonten.mode === "editor") {
      const tersimpan = (pesan: string) => () => {
        setAksi({ mengirim: false, gagal: null, pesan });
        kembali();
      };
      const { aktivitas } = segmen;
      if (aktivitas === "bedah_soal" || aktivitas === "diskusi") {
        return <EditorBedahDiskusiLive key={segmen.id} meja={meja} segmen={{ ...segmen, aktivitas }} accessToken={accessToken}
          onBack={kembali} onSimpan={tersimpan(aktivitas === "bedah_soal" ? "Soal Bedah soal disimpan." : "Pemantik Diskusi disimpan.")} />;
      }
      if (aktivitas === "flashcard" || aktivitas === "quiz") {
        return <EditorFlashcardQuizLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken}
          onBack={kembali} onSimpan={tersimpan(aktivitas === "quiz" ? "Soal Kuis disimpan." : "Flashcard disimpan.")} />;
      }
      return <EditorPresentasiLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken}
        onBack={kembali} onSimpan={tersimpan("Slide presentasi disimpan.")} />;
    }
    if (segmen?.aktivitas === "flashcard") return <FlashcardLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken} onBack={kembali} />;
    if (segmen?.aktivitas === "quiz") return <QuizLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken} onBack={kembali} />;
    if (segmen) return <PenampilSegmenLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken} onBack={kembali} />;
  }
  if (layar === "edit") {
    return <EditMejaLive meja={meja} accessToken={accessToken} onBack={() => setLayar("detail")} onSimpan={(baru) => {
      setMuat({ meja: baru });
      setDisimpan(true);
      setLayar("detail");
    }} />;
  }
  if (layar === "qr-host") {
    return <QrHostLive mejaId={meja.id} topik={meja.topik} jumlahHadir={meja.jumlahHadir} accessToken={accessToken}
      onBack={() => (qrDariRundown ? setLayar("rundown") : keDetail())} />;
  }
  if (layar === "rundown") {
    return <RundownLive meja={meja} accessToken={accessToken} selisih={selisih} onBack={() => keDetail()}
      onQr={() => { setQrDariRundown(true); setLayar("qr-host"); }}
      onPenampil={(segmenId) => setLayarKonten({ segmenId, mode: "penampil" })}
      onJam={(hasil) => {
        terimaJam(hasil);
        if (meja.status === "terjadwal" && hasil.jam.status !== "terjadwal") setUlangan((n) => n + 1);
        if (hasil.jam.status === "selesai") router.push(`/meja/${id}/review`);
      }}
      onCheckin={({ saya }) => {
        perbarui((m) => ({ ...m, saya }));
        setUlangan((n) => n + 1);
      }}
      onSegmen={(segmen) => perbarui((m) => denganSegmen(m, segmen))}
      onPulang={(hasil) => {
        perbarui((m) => ({ ...m, saya: { ...m.saya, pulangAt: new Date(Date.now() + selisih).toISOString(), durasiDetik: hasil.durasiDetik } }));
        setUlangan((n) => n + 1);
      }}
      onBatal={terima} />;
  }
  if (layar === "scan") {
    return <ScannerQrLive mejaId={meja.id} topik={meja.topik} accessToken={accessToken} onBack={() => keDetail()} onBerhasil={() => keDetail()} />;
  }
  return (
    <TampilanMeja meja={meja} disimpan={disimpan} aksi={aksi}
      onEdit={() => { setDisimpan(false); setLayar("edit"); }}
      onLayar={(next) => { setQrDariRundown(false); setLayar(next); }}
      onKonten={setLayarKonten}
      onGabung={() => void ubahGabung("POST")}
      onBatalGabung={() => void ubahGabung("DELETE")}
      onDiblokir={() => { setMuat(null); setUlangan((n) => n + 1); }}
      onKeluarkan={keluarkan} />
  );
}

type AksiKehadiran = {
  aksi: { mengirim: boolean; gagal: string | null; pesan: string | null };
  onLayar: (layar: "scan" | "qr-host" | "rundown") => void;
  onGabung: () => void;
  onBatalGabung: () => void;
  onKeluarkan: (profilId: string) => Promise<string | null>;
};

const tanggalWib = (d: Date) => jadwalFormMeja(d.toISOString()).tanggal;

function TampilanMeja({ meja, disimpan, onEdit, aksi, onLayar, onGabung, onBatalGabung, onKonten, onDiblokir, onKeluarkan }: {
  meja: MejaDetail;
  disimpan: boolean;
  onEdit: () => void;
  onKonten: (layar: LayarKonten) => void;
  onDiblokir: () => void;
} & AksiKehadiran) {
  const waktu = useWaktuMeja();
  const privat = meja.grup.visibilitas === "privat";
  const lokasi = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat : null;
  const kelola = meja.saya.isHost || meja.saya.isCohost;
  const berakhir = meja.status === "selesai" || meja.status === "dibatalkan";
  const mulai = new Date(meja.mulaiRencana);
  const sedangJalan = !berakhir && meja.status !== "terjadwal";
  // Sama dengan aturan server: Meja terjadwal hanya bisa check-in di tanggal mulainya (WIB)
  const bolehCheckin = sedangJalan || (waktu > 0 && tanggalWib(mulai) === tanggalWib(new Date(waktu)));
  const dibekukan = meja.keanggotaan.dibekukanSampai && Date.parse(meja.keanggotaan.dibekukanSampai) > waktu ? meja.keanggotaan.dibekukanSampai : null;

  return (
    <div className={styles.page}>
      <TombolNavigasi href="/peta">Kembali ke Peta</TombolNavigasi>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{meja.grup.nama}</p>
        <h1 className="page-title">{meja.topik}</h1>
        <div className={styles.tags}>
          <span>{meja.mapel}</span>
          <span className={privat ? styles.tagPrivate : styles.tagPublic}>{privat ? "Privat" : "Publik"}</span>
          <span>{labelStatus[meja.status]}</span>
        </div>
        <p>Pemandu {meja.host.nama}{meja.cohost && ` · Pendamping pemandu ${meja.cohost.nama}`} · {meja.jumlahGabung} bergabung · {meja.jumlahHadir} hadir</p>
      </header>

      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-lokasi">
            <h2 id="judul-lokasi" className="panel-title">Lokasi Meja</h2>
            <div className={styles.panelBody}>
              {lokasi ? (
                <>
                  <p className={styles.place}>{lokasi.nama}</p>
                  <p>{lokasi.alamat}</p>
                </>
              ) : (
                <>
                  <p className={styles.place}>{meja.lokasi.tingkat === "area" && meja.lokasi.area.label}</p>
                  <p>Alamat dan patokan tersedia untuk anggota Grup.</p>
                </>
              )}
              <p>{tanggal.format(mulai)} · {jam.format(mulai)}–{jam.format(new Date(meja.selesaiRencana))} WIB</p>
              {(meja.patokanTeks || meja.patokanFotoUrl) && (
                <div className={styles.patokan}>
                  <strong>Patokan</strong>
                  {meja.patokanTeks && <p>{meja.patokanTeks}</p>}
                  {meja.patokanFotoUrl && <Image unoptimized width={640} height={400} src={meja.patokanFotoUrl} alt="Foto patokan Meja" />}
                </div>
              )}
              {meja.suasana && <p>Suasana · {meja.suasana}</p>}
            </div>
          </section>

          {lokasi && meja.segmen.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-rundown">
              <h2 id="judul-rundown" className="panel-title">Susunan kegiatan</h2>
              {kelola && aksi.pesan && <p className={styles.feedback} role="status">{aksi.pesan}</p>}
              <ol className={styles.rundown}>
                {meja.segmen.map((segmen) => (
                  <li key={segmen.id} data-istirahat={segmen.aktivitas === "istirahat"}>
                    <time dateTime={segmen.mulaiRencana}>{jam.format(new Date(segmen.mulaiRencana))}</time>
                    <div>
                      <strong>{labelAktivitas[segmen.aktivitas]}</strong>
                      {segmen.topik && <p>{segmen.topik}</p>}
                      {segmen.catatan && <p>{segmen.catatan}</p>}
                      {kelola && butuhTopikChallenge(segmen.aktivitas) && (
                        <StatusKonten meja={meja} segmen={segmen} waktu={waktu} onKonten={onKonten} />
                      )}
                      {(kelola || meja.saya.checkinAt) && meja.status !== "dibatalkan" && segmen.jumlahKonten > 0
                        && (bukaKonten(segmen) || (kelola && segmen.aktivitas === "presentasi")) && (
                          <button type="button" className={styles.primary} onClick={() => onKonten({ segmenId: segmen.id, mode: "penampil" })}>
                            {memakaiPenampil(segmen.aktivitas) ? "Buka penampil" : "Buka"} {labelAktivitas[segmen.aktivitas]}
                          </button>
                      )}
                    </div>
                    <span>{segmen.durasiRencanaMenit} menit</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {meja.materi.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-materi-meja">
              <h2 id="judul-materi-meja" className="panel-title">Materi Meja</h2>
              <ul className={`${styles.panelBody} ${styles.materiList}`}>
                {meja.materi.map((item) => (
                  <li key={item.id}>
                    <a className={styles.materiLink} href={item.url ?? item.fileUrl ?? "#"} target="_blank" rel="noreferrer">
                      <strong>{item.judul}</strong>
                      <small>{tipeMateri(item)}</small>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

   <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-kehadiran">
            <h2 id="judul-kehadiran" className="panel-title">Kehadiran</h2>
            <div className={styles.panelBody}>
              {berakhir ? (
                <>
                  <p className={styles.feedback}>{meja.status === "dibatalkan" ? "Meja ini dibatalkan." : "Sesi Meja sudah selesai."}</p>
                  {meja.status === "dibatalkan" && <p>{meja.alasanBatal ? `Alasan: ${meja.alasanBatal}` : "Dibatalkan tanpa alasan atau otomatis karena kehadiran peserta belum dikonfirmasi."}</p>}
                  {meja.saya.durasiDetik !== null && <p>Anda belajar {formatDurasi(meja.saya.durasiDetik)} di Meja ini.</p>}
                  {(kelola || meja.saya.sudahGabung) && <Link className={styles.primary} href={`/meja/${meja.id}/review`}>Lihat Ulasan Meja</Link>}
                </>
              ) : dibekukan ? (
                <p className={styles.feedback} role="status">
                  Anda dibekukan di Grup ini sampai {formatTanggalMeja.format(new Date(dibekukan))} · {jam.format(new Date(dibekukan))} WIB. Anda dapat bergabung dan mengonfirmasi kehadiran setelah pembekuan berakhir.
                </p>
              ) : kelola ? (
                <>
                  <p className={styles.feedback}>Anda adalah {meja.saya.isHost ? "Pemandu" : "pendamping pemandu"} Meja ini.</p>
                  {meja.saya.checkinAt && !meja.saya.pulangAt && <p>Kehadiran Anda tercatat sebagai peserta.</p>}
                  {meja.saya.durasiDetik !== null && <p>Waktu belajar Anda {formatDurasi(meja.saya.durasiDetik)} tersimpan di statistik.</p>}
                  {disimpan && <p className={styles.feedback} role="status">Perubahan Meja disimpan.</p>}
                  {meja.status === "terjadwal" && lokasi && <button type="button" className={styles.secondary} onClick={onEdit}>Ubah Meja</button>}
                  <button type="button" className={styles.primary} onClick={() => onLayar("rundown")}>Buka susunan kegiatan pemandu</button>
                  <button type="button" className={styles.secondary} onClick={() => onLayar("qr-host")}>QR kedatangan</button>
                </>
              ) : meja.saya.checkinAt ? (
                <>
                  <p className={styles.feedback} role="status">
                    {meja.saya.pulangAt
                      ? `Anda telah mengakhiri kehadiran. Waktu belajar Anda ${formatDurasi(meja.saya.durasiDetik ?? 0)} tersimpan di statistik.`
                      : <><strong>Kehadiran berhasil dikonfirmasi.</strong> Kehadiran Anda tercatat di Meja ini.</>}
                  </p>
                  {!meja.saya.pulangAt && (sedangJalan
                    ? <button type="button" className={styles.primary} onClick={() => onLayar("rundown")}>Masuk Meja Berlangsung</button>
                    : <p>Menunggu pemandu memulai Meja.</p>)}
                </>
              ) : meja.saya.sudahGabung ? (
                <>
                  <p className={styles.feedback} role="status">
                    <strong>{aksi.pesan ?? "Anda sudah bergabung."}</strong> {bolehCheckin ? "Pindai kode QR dari pemandu saat tiba." : "Konfirmasi kehadiran tersedia pada hari pelaksanaan Meja."}
                  </p>
                  {aksi.gagal && <p role="alert">{aksi.gagal}</p>}
                  <div className={styles.actions}>
                    {bolehCheckin && <button type="button" className={styles.primary} disabled={aksi.mengirim} onClick={() => onLayar("scan")}>Konfirmasi kehadiran</button>}
                    <button type="button" className={styles.secondary} disabled={aksi.mengirim} onClick={onBatalGabung}>
                      {aksi.mengirim ? "Memproses…" : "Batalkan keikutsertaan"}
                    </button>
                  </div>
                </>
              ) : lokasi ? (
                <>
                  {aksi.pesan && <p className={styles.feedback} role="status">{aksi.pesan}</p>}
                  <p>{meja.keanggotaan.isAnggota ? "Bergabunglah untuk mengikuti sesi dan mengonfirmasi kehadiran saat tiba." : "Bergabung dengan Meja ini juga mendaftarkan Anda sebagai anggota Grup publik tersebut."}</p>
                  {aksi.gagal && <p role="alert">{aksi.gagal}</p>}
                  <button type="button" className={styles.primary} disabled={aksi.mengirim} onClick={onGabung}>
                    {aksi.mengirim ? "Memproses…" : "Bergabung dengan Meja"}
                  </button>
                </>
              ) : (
                <>
                  {/* Non-anggota Grup privat: minta gabung lewat halaman Grup (user-flow: Meja → minta gabung Grup → disetujui Owner) */}
                  {meja.keanggotaan.permintaanPending ? (
                    <p className={styles.feedback} role="status">Permintaan bergabung ke {meja.grup.nama} masih menunggu persetujuan pemilik Grup. Setelah disetujui, Anda dapat bergabung dengan Meja ini.</p>
                  ) : (
                    <>
                      <p>Meja ini milik Grup privat {meja.grup.nama}. Ajukan permintaan bergabung dengan Grup. Setelah disetujui, Anda dapat bergabung dengan Meja ini.</p>
                      <Link className={styles.primary} href={`/grup?grup=${meja.grup.id}`}>Ajukan permintaan bergabung</Link>
                    </>
                  )}
                </>
              )}
            </div>
          </section>
          <PesertaLive meja={meja} onKeluarkan={onKeluarkan} />
          {!kelola && (
            <section className="retro-panel" aria-labelledby="judul-moderasi-meja">
              <h2 id="judul-moderasi-meja" className="panel-title">Keamanan</h2>
              <div className={styles.panelBody}>
                <BlokirAkunLive profil={meja.host} onDiblokir={onDiblokir} />
                {/* Laporan hanya untuk anggota Grup (ADR-0012) */}
                {meja.keanggotaan.isAnggota && (
                  <LaporkanLive grupId={meja.grup.id} target={{ targetJenis: "meja", targetId: meja.id, targetLabel: meja.topik }} />
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// Aktivitas yang punya editor dengan data sungguhan
const labelTombolEditor: Partial<Record<Segmen["aktivitas"], string>> = { presentasi: "slide", bedah_soal: "soal", diskusi: "pemantik", flashcard: "kartu", quiz: "soal" };

// Tombol buka konten di rundown saat segmen berjalan/selesai (Quiz yang selesai = hasil)
function bukaKonten(segmen: Segmen): boolean {
  if (segmen.status === "berjalan" || segmen.status === "selesai") {
    return memakaiPenampil(segmen.aktivitas) || segmen.aktivitas === "flashcard" || segmen.aktivitas === "quiz";
  }
  return false;
}

function StatusKonten({ meja, segmen, waktu, onKonten }: {
  meja: MejaDetail;
  segmen: MejaDetail["segmen"][number];
  waktu: number;
  onKonten: (layar: LayarKonten) => void;
}) {
  const terkunci = alasanKontenTerkunci(meja, segmen.status, waktu);
  const siap = segmen.jumlahKonten > 0;
  const label = labelTombolEditor[segmen.aktivitas];
  const lihatDiPenampil = segmen.aktivitas === "presentasi" && meja.status !== "dibatalkan";
  return (
    <div className={konten.tahap}>
      <strong className={konten.status} data-state={terkunci ? "terkunci" : siap ? "siap" : "kosong"}>
        {terkunci ? "Terkunci" : siap ? "Konten siap" : "Belum ada konten"}
      </strong>
      {siap ? <small>{segmen.jumlahKonten} {namaItemChallenge[segmen.aktivitas as keyof typeof namaItemChallenge]}</small>
        : <small>Segmen tetap dapat berjalan dengan pengatur waktu.</small>}
      {label && (!terkunci || (siap && !lihatDiPenampil)) && (
        <button type="button" className={styles.secondary} onClick={() => onKonten({ segmenId: segmen.id, mode: "editor" })}>
          {terkunci ? `Lihat ${label}` : siap ? `Ubah ${label}` : `Siapkan ${label}`}
        </button>
      )}
    </div>
  );
}

// Body PATCH: jam mulai hanya dikirim jika diubah, supaya Meja yang jam mulainya sudah dekat tidak ditolak
function keBodyUbah(r: RencanaMejaPreview, awal: MejaDetail): UbahMejaBody {
  return {
    mapel: r.mapel,
    topik: r.topik,
    ...(r.mulaiRencana !== awal.mulaiRencana && { mulaiRencana: r.mulaiRencana }),
    tempatId: r.tempat.id,
    patokanTeks: r.patokanTeks ?? null,
    ...(r.patokanFotoPath !== undefined && { patokanFotoPath: r.patokanFotoPath }),
    suasana: r.suasana ?? null,
    cohostId: r.cohost?.id ?? null,
    segmen: r.segmen.map(({ aktivitas, durasiRencanaMenit, catatan, topik }) => ({ aktivitas, durasiRencanaMenit, catatan, topik: topik ?? null })),
    // Mengganti seluruh Materi Meja sesuai pilihan di form (urutan = urutan tampil)
    materiRakIds: r.materi.map((m) => m.id),
  };
}

function EditMejaLive({ meja, accessToken, onBack, onSimpan }: {
  meja: MejaDetail;
  accessToken: string;
  onBack: () => void;
  onSimpan: (meja: MejaDetail) => void;
}) {
  const [anggota, setAnggota] = useState<ProfilRingkas[] | null>(null);
  const [rak, setRak] = useState<RakItemRingkas[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    requestMeja(`/api/groups/${meja.grup.id}/members`, z.array(Anggota), { token: accessToken, signal: controller.signal })
      .then((daftar) => setAnggota(daftar.map((a) => a.profil).filter((p) => p.id !== meja.host.id)))
      .catch(() => {
        if (!controller.signal.aborted) setAnggota(meja.cohost ? [meja.cohost] : []);
      });
    // Pilihan Materi Meja dari Rak Grup. Jika gagal, pakai materi yang sudah terpasang
    // supaya simpan tidak menghapus materi lama (materiRakIds mengganti seluruh daftar).
    requestMeja(`/api/groups/${meja.grup.id}/rak`, z.array(RakItemRingkas), { token: accessToken, signal: controller.signal })
      .then(setRak)
      .catch(() => {
        if (!controller.signal.aborted) setRak(meja.materi);
      });
    return () => controller.abort();
  }, [meja.grup.id, meja.host.id, meja.cohost, meja.materi, accessToken]);

  if (!anggota || !rak) return <p role="status">Memuat anggota Grup…</p>;
  return (
    <FormRencanaMeja grup={meja.grup} awal={meja} anggota={anggota} rak={rak} accessToken={accessToken} onBack={onBack}
      onSimpan={async (rencana) => {
        try {
          onSimpan(await requestMeja(`/api/meja/${meja.id}`, MejaDetail, { token: accessToken, method: "PATCH", body: keBodyUbah(rencana, meja) }));
          return null;
        } catch (e) {
          return pesanGagal(e);
        }
      }} />
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";
import type { ProfilRingkas } from "@/contracts/akun";
import { Anggota } from "@/contracts/grup";
import { MejaDetail, type UbahMejaBody } from "@/contracts/meja";
import { MejaApiError, pesanGagal, requestMeja } from "@/lib/meja-client";
import type { RencanaMejaPreview } from "../../_meja/buka-meja-contoh";
import { namaItemChallenge } from "../../_meja/challenge-preview-data";
import { alasanKontenTerkunci, butuhTopikChallenge, formatJamMeja as jam, formatTanggalMeja, labelAktivitas } from "../../_meja/jadwal-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { useStudyPreview } from "../../_study/study-preview";
import { FormRencanaMeja } from "../../grup/_ui/buka-meja-form";
import { tipeMateri } from "../../grup/_ui/materi-preview";
import konten from "../../_meja/challenge.module.css";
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

// Detail Meja dengan data sungguhan dari GET /api/meja/:id; Edit Meja lewat PATCH
export function MejaLive({ id }: { id: string }) {
  const { accessToken } = useStudyPreview();
  const [muat, setMuat] = useState<Muat>(null);
  const [ulangan, setUlangan] = useState(0);
  const [edit, setEdit] = useState(false);
  const [disimpan, setDisimpan] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    requestMeja(`/api/meja/${id}`, MejaDetail, { token: accessToken, signal: controller.signal })
      .then((meja) => setMuat({ meja }))
      .catch((e) => {
        if (!controller.signal.aborted) setMuat({ gagal: pesanGagal(e), tidakAda: e instanceof MejaApiError && e.code === "NOT_FOUND" });
      });
    return () => controller.abort();
  }, [id, accessToken, ulangan]);

  if (!muat) return <p role="status">Memuat Meja…</p>;
  if ("gagal" in muat) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">{muat.tidakAda ? "Meja tidak ditemukan" : "Meja belum bisa dimuat"}</h1>
        {!muat.tidakAda && <p role="alert">{muat.gagal}</p>}
        {!muat.tidakAda && <button type="button" className={styles.secondary} onClick={() => { setMuat(null); setUlangan((n) => n + 1); }}>Coba lagi</button>}
        <Link className={styles.back} href="/peta">← Kembali ke Peta</Link>
      </div>
    );
  }

  const { meja } = muat;
  if (edit) {
    return <EditMejaLive meja={meja} accessToken={accessToken} onBack={() => setEdit(false)} onSimpan={(baru) => {
      setMuat({ meja: baru });
      setDisimpan(true);
      setEdit(false);
    }} />;
  }
  return <TampilanMeja meja={meja} disimpan={disimpan} onEdit={() => { setDisimpan(false); setEdit(true); }} />;
}

function TampilanMeja({ meja, disimpan, onEdit }: { meja: MejaDetail; disimpan: boolean; onEdit: () => void }) {
  const waktu = useWaktuMeja();
  const privat = meja.grup.visibilitas === "privat";
  const lokasi = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat : null;
  const kelola = meja.saya.isHost || meja.saya.isCohost;
  const berakhir = meja.status === "selesai" || meja.status === "dibatalkan";
  const mulai = new Date(meja.mulaiRencana);

  return (
    <div className={styles.page}>
      <Link className={styles.back} href="/peta">← Kembali ke Peta</Link>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{meja.grup.nama}</p>
        <h1 className="page-title">{meja.topik}</h1>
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
              <h2 id="judul-rundown" className="panel-title">Rundown</h2>
              <ol className={styles.rundown}>
                {meja.segmen.map((segmen) => (
                  <li key={segmen.id} data-istirahat={segmen.aktivitas === "istirahat"}>
                    <time dateTime={segmen.mulaiRencana}>{jam.format(new Date(segmen.mulaiRencana))}</time>
                    <div>
                      <strong>{labelAktivitas[segmen.aktivitas]}</strong>
                      {segmen.topik && <p>{segmen.topik}</p>}
                      {segmen.catatan && <p>{segmen.catatan}</p>}
                      {kelola && butuhTopikChallenge(segmen.aktivitas) && <StatusKonten meja={meja} segmen={segmen} waktu={waktu} />}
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

        <section className="retro-panel" aria-labelledby="judul-kehadiran">
          <h2 id="judul-kehadiran" className="panel-title">Kehadiran</h2>
          <div className={styles.panelBody}>
            {berakhir ? (
              <p className={styles.feedback}>{meja.status === "dibatalkan" ? "Meja ini dibatalkan." : "Sesi Meja sudah selesai."}</p>
            ) : meja.keanggotaan.dibekukanSampai ? (
              <p className={styles.feedback} role="status">
                Kamu dibekukan di Grup ini sampai {formatTanggalMeja.format(new Date(meja.keanggotaan.dibekukanSampai))} · {jam.format(new Date(meja.keanggotaan.dibekukanSampai))} WIB.
              </p>
            ) : kelola ? (
              <>
                <p className={styles.feedback}>Kamu adalah {meja.saya.isHost ? "Host" : "co-host"} Meja ini.</p>
                {disimpan && <p className={styles.feedback} role="status">Perubahan Meja disimpan.</p>}
                {meja.status === "terjadwal" && lokasi && <button type="button" className={styles.secondary} onClick={onEdit}>Edit Meja</button>}
              </>
            ) : meja.saya.checkinAt ? (
              <p className={styles.feedback} role="status">
                {meja.saya.pulangAt ? "Kamu sudah pulang duluan." : <><strong>Check-in berhasil.</strong> Kehadiranmu tercatat di Meja ini.</>}
              </p>
            ) : meja.saya.sudahGabung ? (
              <p className={styles.feedback} role="status"><strong>Kamu sudah gabung.</strong> Scan QR dari Host saat tiba.</p>
            ) : lokasi ? (
              <p>{meja.keanggotaan.isAnggota ? "Gabung untuk ikut sesi dan check-in saat tiba." : "Gabung Meja ini sekaligus menjadi anggota Grup publiknya."}</p>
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

// Status konten Challenge untuk Host (tampilan sama dengan StatusKontenChallenge, tanpa tombol editor yang belum tersambung)
function StatusKonten({ meja, segmen, waktu }: { meja: MejaDetail; segmen: MejaDetail["segmen"][number]; waktu: number }) {
  const terkunci = alasanKontenTerkunci(meja, segmen.status, waktu);
  const siap = segmen.jumlahKonten > 0;
  return (
    <div className={konten.tahap}>
      <strong className={konten.status} data-state={terkunci ? "terkunci" : siap ? "siap" : "kosong"}>
        {terkunci ? "Terkunci" : siap ? "Konten siap" : "Belum ada konten"}
      </strong>
      {siap ? <small>{segmen.jumlahKonten} {namaItemChallenge[segmen.aktivitas as keyof typeof namaItemChallenge]}</small>
        : <small>Segmen bisa berjalan sebagai timer biasa.</small>}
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
    suasana: r.suasana ?? null,
    cohostId: r.cohost?.id ?? null,
    segmen: r.segmen.map(({ aktivitas, durasiRencanaMenit, catatan, topik }) => ({ aktivitas, durasiRencanaMenit, catatan, topik: topik ?? null })),
  };
}

function EditMejaLive({ meja, accessToken, onBack, onSimpan }: {
  meja: MejaDetail;
  accessToken: string;
  onBack: () => void;
  onSimpan: (meja: MejaDetail) => void;
}) {
  const [anggota, setAnggota] = useState<ProfilRingkas[] | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    requestMeja(`/api/groups/${meja.grup.id}/members`, z.array(Anggota), { token: accessToken, signal: controller.signal })
      .then((daftar) => setAnggota(daftar.map((a) => a.profil).filter((p) => p.id !== meja.host.id)))
      .catch(() => {
        if (!controller.signal.aborted) setAnggota(meja.cohost ? [meja.cohost] : []);
      });
    return () => controller.abort();
  }, [meja.grup.id, meja.host.id, meja.cohost, accessToken]);

  if (!anggota) return <p role="status">Memuat anggota Grup…</p>;
  return (
    <FormRencanaMeja grup={meja.grup} awal={meja} anggota={anggota} rak={[]} accessToken={accessToken} onBack={onBack}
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

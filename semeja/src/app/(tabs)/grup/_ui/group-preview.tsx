"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { Id } from "@/contracts/common";
import { GabungKodeBody, GrupDetail, GrupRingkas, PermintaanBody, type GrupTemuan, type UndanganGrup } from "@/contracts/grup";
import {
  ambilGrup, ambilUndanganGrupApi, gabungGrup as gabungGrupApi, gabungLewatKode, hapusAnggotaGrup, kirimPermintaan, pesanGagalGrup,
  tautanUndanganGrup, temukanGrupApi, ubahGrup,
} from "@/lib/grup-client";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import { formatJamMeja, formatTanggalMeja } from "../../_meja/jadwal-meja";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { mejaBerakhir } from "../../_meja/jalankan-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { useStudyPreview } from "../../_study/study-preview";
import { BukaMejaForm, MejaTerbit } from "./buka-meja-form";
import { FormGrup } from "./form-grup";
import { LeaderboardPanel, RakPanel } from "./group-content-panels";
import {
  akunContoh, keanggotaanPengunjung, visibilitasLabel,
  type GrupPreviewData,
} from "./group-data";
import { AnggotaPanelApi, LeaderboardPanelApi, MejaPanelApi, ModerasiPanelApi, PermintaanPanelApi, RakPanelApi } from "./group-api-panels";
import { AnggotaPanel, ModerasiPanel, PermintaanPanel, UndanganPanel, type UpdateGrup } from "./group-owner-panels";
import { formatPembekuan, mejaDiblokir, pembekuanSaya, useGrupPreview } from "./grup-preview-store";
import styles from "./group.module.css";

type Panel = "meja" | "rak" | "leaderboard" | "anggota" | "permintaan" | "moderasi" | "undangan";
type View =
  | { layar: "daftar" }
  | { layar: "detail"; id: string; panel: Panel }
  | { layar: "minta" | "edit" | "buka-meja"; id: string }
  | { layar: "meja-terbit"; id: string; mejaId: string };
/** Gabung lewat kode undangan; resolve ke pesan error, atau null jika berhasil. */
type GabungKode = (kode: string) => Promise<string | null>;

const memberPanels: { id: Panel; label: string }[] = [
  { id: "meja", label: "Meja" },
  { id: "rak", label: "Rak" },
  { id: "leaderboard", label: "Papan peringkat" },
  { id: "anggota", label: "Anggota" },
];

function RingkasanKartuGrup({ detail, keterangan, pending }: { detail: GrupRingkas; keterangan?: string; pending?: boolean }) {
  return (
    <>
      <span className={`${styles.groupIcon} ${detail.visibilitas === "privat" ? styles.privateIcon : ""}`} aria-hidden="true">
        {detail.nama.charAt(0)}
      </span>
      <span>
        <strong>{detail.nama}</strong>
        <small>{visibilitasLabel(detail.visibilitas)} · {detail.jumlahAnggota} anggota{keterangan && ` · ${keterangan}`}</small>
        {pending && <small className={styles.pendingText}>Permintaan menunggu</small>}
      </span>
      <span aria-hidden="true">›</span>
    </>
  );
}

function KartuGrup({ detail, onOpen }: { detail: GrupDetail; onOpen: () => void }) {
  return <button type="button" className={styles.groupRow} onClick={onOpen}>
    <RingkasanKartuGrup detail={detail} pending={detail.saya.permintaanPending}
      keterangan={detail.saya.peran === "owner" ? "Anda adalah pemilik Grup" : `Pemilik @${detail.owner.username}`} />
  </button>;
}

function FormKode() {
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    // Kode dari server selalu huruf besar, jadi input pengguna disamakan dulu.
    const result = GabungKodeBody.safeParse({ code: String(fields.get("kode") ?? "").trim().toUpperCase() });
    if (!result.success) {
      setError("Kode undangan berisi 6–32 karakter.");
      return;
    }
    setError("");
    const path = tautanUndanganGrup(result.data.code);
    if (window.location.pathname + window.location.search !== path) window.history.pushState(null, "", path);
    window.scrollTo(0, 0);
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-gabung-kode-title">
      <h2 id="grup-gabung-kode-title" className="panel-title">Bergabung dengan kode</h2>
      <form className={styles.panelBody} method="post" onSubmit={submit}>
        <label className={styles.field}>Kode undangan<input name="kode" placeholder="UTBK-CONTOH" maxLength={32} required onChange={() => setError("")} /></label>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.primary} type="submit">Lihat undangan</button>
      </form>
    </section>
  );
}

function UndanganMasuk({ kode, contoh, onJoin }: { kode: string; contoh?: GrupPreviewData; onJoin: GabungKode }) {
  const { accessToken } = useStudyPreview();
  const [hasil, setHasil] = useState<{ data: UndanganGrup } | { gagal: string }>();
  const [ulangan, setUlangan] = useState(0);
  const [error, setError] = useState("");
  const [proses, setProses] = useState(false);
  const kodeValid = GabungKodeBody.safeParse({ code: kode }).success;

  useEffect(() => {
    if (!kodeValid || contoh) return;
    const controller = new AbortController();
    ambilUndanganGrupApi(kode, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [accessToken, contoh, kode, kodeValid, ulangan]);

  const grup = contoh
    ? { ...contoh.detail, isAnggota: contoh.detail.saya.isAnggota }
    : hasil && "data" in hasil ? hasil.data : undefined;

  async function terima() {
    setProses(true);
    setError("");
    const gagal = await onJoin(kode);
    setProses(false);
    if (gagal) setError(gagal);
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-undangan-masuk">
      <h2 id="grup-undangan-masuk" className="panel-title">{grup ? `Undangan dari ${grup.nama}` : "Undangan Grup"}</h2>
      <div className={styles.panelBody}>
        {!kodeValid && <p role="alert" className={styles.error}>Kode undangan berisi 6–32 karakter.</p>}
        {kodeValid && !grup && !hasil && <p role="status">Memeriksa undangan…</p>}
        {hasil && "gagal" in hasil && <GagalMuatGrup pesan={hasil.gagal} ulang={() => {
          setHasil(undefined);
          setUlangan(n => n + 1);
        }} />}
        {grup && <p>{visibilitasLabel(grup.visibilitas)}</p>}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {grup && (grup.isAnggota && !contoh
          ? <Link className={styles.primary} href={`/grup?grup=${grup.id}`}>Buka grup</Link>
          : <button type="button" className={styles.primary} disabled={proses} onClick={terima}>
            {proses ? "Memproses…" : grup.isAnggota ? "Buka grup" : "Terima undangan"}
          </button>
        )}
      </div>
    </section>
  );
}

/** Jeda ketik sebelum pencarian dikirim, supaya tidak ada request untuk setiap huruf. */
const JEDA_CARI_MS = 300;

/**
 * Bagian "Temukan grup": Grup dari database yang belum kamu ikuti (`GET /api/groups?discover=1&q=`).
 * Kartu membuka detail Grup tersimpan (`/grup?grup=<id>`), tempat tombol Gabung / Minta gabung berada.
 */
function TemukanGrup() {
  const { accessToken } = useStudyPreview();
  const [kata, setKata] = useState("");
  const [cari, setCari] = useState("");
  const [hasil, setHasil] = useState<{ q: string; data: GrupTemuan[] } | { q: string; gagal: string }>();
  const [ulangan, setUlangan] = useState(0);

  // Debounce: kata yang diketik baru dipakai sebagai query setelah pengguna berhenti mengetik.
  useEffect(() => {
    const timer = setTimeout(() => setCari(kata.trim()), JEDA_CARI_MS);
    return () => clearTimeout(timer);
  }, [kata]);

  useEffect(() => {
    // Batalkan request lama saat query berubah, supaya hasil pencarian lama tidak menimpa yang baru.
    const controller = new AbortController();
    temukanGrupApi(cari, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ q: cari, data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ q: cari, gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [accessToken, cari, ulangan]);

  // Hasil untuk query lama dianggap belum ada, jadi status "Mencari…" tampil selama query baru diproses.
  const terkini = hasil?.q === cari ? hasil : undefined;

  return (
    <section aria-labelledby="grup-temukan-title" className={styles.sectionStack}>
      <h2 id="grup-temukan-title" className={styles.sectionTitle}>Temukan grup</h2>
      {/* Pencarian nama Grup */}
      <label className={styles.field}>
        Cari nama grup
        <input type="search" value={kata} maxLength={60} placeholder="contoh: matematika" onChange={e => setKata(e.target.value)} />
      </label>
      {!terkini && <p role="status">{cari ? "Mencari grup…" : "Memuat grup…"}</p>}
      {terkini && "gagal" in terkini && <GagalMuatGrup pesan={terkini.gagal} ulang={() => {
        setHasil(undefined);
        setUlangan(n => n + 1);
      }} />}
      {terkini && "data" in terkini && <>
        {!terkini.data.length && <p className={styles.notice}>
          {cari ? `Tidak ada Grup bernama "${cari}" yang belum Anda ikuti.` : "Belum ada Grup lain yang dapat Anda ikuti."}
        </p>}
        {/* Daftar Grup temuan */}
        {terkini.data.map(grup => <Link key={grup.id} className={styles.groupRow} href={`/grup?grup=${grup.id}`}>
          <RingkasanKartuGrup detail={grup} pending={grup.permintaanPending} keterangan={`Pemilik @${grup.owner.username}`} />
        </Link>)}
      </>}
    </section>
  );
}

function DaftarGrup({ groups, onOpen, onJoinCode }: {
  groups: GrupPreviewData[];
  onOpen: (id: string, panel?: Panel) => void;
  onJoinCode: GabungKode;
}) {
  const { accessToken } = useStudyPreview();
  const kodeUndangan = useSearchParams().get("undangan")?.trim().toUpperCase();
  const [tersimpan, setTersimpan] = useState<{ data: GrupRingkas[] } | { gagal: string }>();
  const [ulangan, setUlangan] = useState(0);
  const mine = groups.filter(group => group.detail.saya.isAnggota);
  const owned = mine.filter(group => group.detail.saya.peran === "owner");

  useEffect(() => {
    const controller = new AbortController();
    requestMeja("/api/groups?mine=1", z.array(GrupRingkas), { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setTersimpan({ data }); })
      .catch(err => { if (!controller.signal.aborted) setTersimpan({ gagal: pesanGagal(err) }); });
    return () => controller.abort();
  }, [accessToken, ulangan]);

  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Grup belajar</h1>
          <p>Temukan Grup belajar dan jadwalkan sesi bersama.</p>
        </div>
        <Link className={styles.primary} href="/grup/buat-grup">+ Buat grup</Link>
      </header>
      {kodeUndangan !== undefined && (
        <UndanganMasuk key={kodeUndangan} kode={kodeUndangan} contoh={groups.find(grup => grup.kodeContoh === kodeUndangan)} onJoin={onJoinCode} />
      )}
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section aria-labelledby="grup-saya-title" className={styles.sectionStack}>
            <h2 id="grup-saya-title" className={styles.sectionTitle}>Grup Anda</h2>
            {!tersimpan && <p role="status">Memuat Grup Anda…</p>}
            {tersimpan && "gagal" in tersimpan && <GagalMuatGrup pesan={tersimpan.gagal} ulang={() => {
              setTersimpan(undefined);
              setUlangan(n => n + 1);
            }} />}
            {tersimpan && "data" in tersimpan && <>
              {!tersimpan.data.length && !mine.length && <p className={styles.notice}>Anda belum bergabung dengan Grup.</p>}
              {tersimpan.data.map(detail => <Link key={detail.id} className={styles.groupRow} href={`/grup?grup=${detail.id}`}>
                <RingkasanKartuGrup detail={detail} />
              </Link>)}
            </>}
            {mine.map(({ detail }) => <KartuGrup key={detail.id} detail={detail} onOpen={() => onOpen(detail.id)} />)}
          </section>
          <TemukanGrup />
        </div>
        <aside className={styles.stack} aria-label="Akses cepat Grup">
          {owned.length > 0 && (
            <section className="retro-panel" aria-labelledby="grup-akses-owner-title">
              <h2 id="grup-akses-owner-title" className="panel-title">Akses pemilik</h2>
              <div className={styles.panelBody}>
                {owned.map(item => {
                  const pending = item.permintaan.filter(request => request.status === "pending").length;
                  return (
                    <div key={item.detail.id} className={styles.entry}>
                      <button type="button" className={styles.recordLink} onClick={() => onOpen(item.detail.id)}>
                        <span className={styles.personIcon} aria-hidden="true">▦</span>
                        <span><strong>Kelola {item.detail.nama}</strong><small>Anggota, Rak, dan pengaturan</small></span>
                        <span aria-hidden="true">›</span>
                      </button>
                      {pending > 0 && (
                        <button type="button" className={styles.inline} onClick={() => onOpen(item.detail.id, "permintaan")}>
                          {pending} permintaan bergabung
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <FormKode />
        </aside>
      </div>
    </>
  );
}

/**
 * Form pesan untuk minta gabung Grup privat.
 * @param onSend Menerima pesan yang sudah valid; boleh async. Error yang dilempar ditampilkan di form.
 */
function FormPermintaan({ group, onSend, onBack }: { group: GrupDetail; onSend: (pesan: string) => void | Promise<void>; onBack: () => void }) {
  const [error, setError] = useState("");
  const [proses, setProses] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    const pesan = String(new FormData(event.currentTarget).get("pesan") ?? "").trim();
    if (!PermintaanBody.safeParse({ pesan }).success) {
      setError("Tulis pesan singkat untuk pemilik.");
      return;
    }
    setError("");
    setProses(true);
    try {
      // Setelah berhasil, pemanggil menutup form ini.
      await onSend(pesan);
    } catch (err) {
      setError(pesanGagalGrup(err));
      setProses(false);
    }
  }

  return (
    <div className={styles.narrow}>
      <TombolNavigasi onClick={onBack} disabled={proses} className={styles.back}>Kembali ke grup</TombolNavigasi>
      <h1 className="page-title">Ajukan permintaan bergabung</h1>
      <section className="retro-panel" aria-labelledby="grup-minta-title">
        <h2 id="grup-minta-title" className="panel-title">{group.nama}</h2>
        <form className={styles.panelBody} method="post" onSubmit={submit}>
          <label className={styles.field}>Pesan untuk pemilik
            <textarea name="pesan" rows={5} maxLength={300} placeholder="Halo, saya ingin bergabung dengan Grup ini untuk belajar bersama." required disabled={proses} />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.primary} type="submit" disabled={proses}>{proses ? "Mengirim…" : "Kirim permintaan"}</button>
        </form>
      </section>
    </div>
  );
}

function AgendaPanel({ group, riwayat = false }: { group: GrupPreviewData; riwayat?: boolean }) {
  const { semuaMeja } = useMejaPreview();
  const { diblokir } = useGrupPreview();
  const data = riwayat ? group.riwayat : group.agenda;
  const sumber = semuaMeja.filter(item => !mejaDiblokir(item.detail, diblokir)
    && (riwayat || item.detail.saya.isHost || group.agenda.some(agenda => agenda.mejaId === item.detail.id)));
  const agendaBaru = sumber.filter((item) => item.grup.id === group.detail.id && mejaBerakhir(item.detail.status) === riwayat).map(({ detail }) => {
    const mulai = new Date(detail.mulaiRencana);
    return {
      mejaId: detail.id,
      judul: detail.topik,
      waktu: `${formatTanggalMeja.format(mulai)} · ${formatJamMeja.format(mulai)} WIB${riwayat ? ` · ${detail.status === "selesai" ? "Selesai" : "Dibatalkan"}` : ""}`,
      tempat: detail.lokasi.tingkat === "persis" ? detail.lokasi.tempat.nama : detail.lokasi.area.label,
    };
  });
  const items = [...agendaBaru, ...data.filter(item => !semuaMeja.some(meja => meja.detail.id === item.mejaId))];
  const id = riwayat ? "grup-meja-riwayat" : "grup-meja-akan-datang";
  return (
    <section className="retro-panel" aria-labelledby={id}>
      <h2 id={id} className="panel-title">{riwayat ? "Riwayat Meja" : "Meja akan datang"}</h2>
      <ul className={styles.panelBody}>
        {!items.length && <li>Belum ada Meja {riwayat ? "yang selesai" : "terjadwal"}.</li>}
        {items.map((item) => {
          const isi = (
            <>
              <span className={styles.personIcon} aria-hidden="true">{riwayat ? "◷" : "▦"}</span>
              <span><strong>{item.judul}</strong><small>{item.waktu} · {item.tempat}</small></span>
            </>
          );
          if (!item.mejaId) return <li key={`${item.judul}-${item.waktu}`} className={styles.recordLink}>{isi}</li>;
          return (
            <li key={item.mejaId}>
              <Link href={`/meja/${item.mejaId}${riwayat ? "/review" : ""}`} className={styles.recordLink}>
                {isi}
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HeroGrup({ detail }: { detail: GrupDetail }) {
  const privateVisitor = detail.visibilitas === "privat" && !detail.saya.isAnggota;
  return (
    <header className={`${styles.hero} ${privateVisitor ? styles.heroPrivate : ""}`}>
      {!privateVisitor && (
        <div className={styles.banner} aria-hidden="true">
          <div className={styles.bannerDesk}><span /><span /><span /></div>
        </div>
      )}
      <div className={styles.heroCopy}>
        <div className={styles.badges}>
          <span>{visibilitasLabel(detail.visibilitas)}</span>
          {detail.saya.peran && <span>{detail.saya.peran === "owner" ? "Pemilik" : "Anggota"}</span>}
        </div>
        <h1>{detail.nama}</h1>
        <p>{detail.jumlahAnggota} anggota · pemilik @{detail.owner.username}</p>
        {detail.deskripsi && <p>{detail.deskripsi}</p>}
      </div>
    </header>
  );
}

function GagalMuatGrup({ pesan, ulang }: { pesan: string; ulang: () => void }) {
  return <div className={styles.actions}>
    <p className={styles.error} role="alert">{pesan}</p>
    <button type="button" className={styles.secondary} onClick={ulang}>Coba lagi</button>
  </div>;
}

/** Tab yang terlihat oleh semua anggota; panel khusus Owner dibuka dari Panel Owner. */
const panelAnggotaTersimpan: { id: Panel; label: string }[] = [
  { id: "meja", label: "Meja" },
  { id: "anggota", label: "Anggota" },
  { id: "rak", label: "Rak" },
  { id: "leaderboard", label: "Papan peringkat" },
];

function pilihPanelTersimpan(panel: string | null, isOwner: boolean, privat: boolean): Panel {
  if (panel === "permintaan" && isOwner && privat) return panel;
  if ((panel === "moderasi" || panel === "undangan") && isOwner) return panel;
  return panelAnggotaTersimpan.find(item => item.id === panel)?.id ?? "meja";
}

/**
 * Detail Grup dari database (`/grup?grup=<id>`), tersambung ke API Grup:
 * gabung Grup publik, minta gabung Grup privat, edit pengaturan (Owner), keluar Grup,
 * kelola anggota, putuskan permintaan, dan bagikan kode undangan.
 * @param id Id Grup dari query `grup`.
 * @param baru true jika baru saja dibuat (dari halaman Buat grup), untuk pesan sukses.
 */
function DetailGrupTersimpan({ id, baru }: { id: string; baru: boolean }) {
  const { accessToken, profil } = useStudyPreview();
  const params = useSearchParams();
  const [hasil, setHasil] = useState<{ detail: GrupDetail } | { gagal: string }>();
  const [ulangan, setUlangan] = useState(0);
  const layar = params.get("layar");
  const [status, setStatus] = useState(baru ? "Grup berhasil dibuat." : "");
  const [error, setError] = useState("");
  const [proses, setProses] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const waktu = useWaktuMeja();

  // Detail dimuat saat id berganti dan setiap `muatUlang()`. Data lama tetap tampil selama memuat ulang.
  useEffect(() => {
    const controller = new AbortController();
    ambilGrup(id, { token: accessToken, signal: controller.signal })
      .then(detail => { if (!controller.signal.aborted) setHasil({ detail }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [id, accessToken, ulangan]);

  const muatUlang = () => setUlangan(n => n + 1);

  function setPanel(panel: Panel) {
    const tujuan = new URLSearchParams(params.toString());
    tujuan.set("panel", panel);
    tujuan.delete("statusLaporan");
    window.history.replaceState(null, "", `?${tujuan}`);
  }

  function setLayar(layar: "detail" | "minta" | "edit") {
    const tujuan = new URLSearchParams(window.location.search);
    if (layar === "detail") tujuan.delete("layar");
    else tujuan.set("layar", layar);
    window.history.replaceState(null, "", `?${tujuan}`);
  }

  /** Jalankan satu aksi API dari tombol: kunci tombol, tampilkan pesan sukses atau error. */
  async function jalankan(aksi: () => Promise<void>, pesanSukses: string) {
    setProses(true);
    setError("");
    setStatus("");
    try {
      await aksi();
      setStatus(pesanSukses);
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProses(false);
    }
  }

  if (!hasil) return <><TombolNavigasi href="/grup" className={styles.back}>Daftar grup</TombolNavigasi><p role="status">Memuat detail grup…</p></>;
  if ("gagal" in hasil) {
    return <>
      <TombolNavigasi href="/grup" className={styles.back}>Daftar grup</TombolNavigasi>
      <GagalMuatGrup pesan={hasil.gagal} ulang={() => { setHasil(undefined); muatUlang(); }} />
    </>;
  }

  const { detail } = hasil;
  const isOwner = detail.saya.peran === "owner";
  const privat = detail.visibilitas === "privat";
  const panel = pilihPanelTersimpan(params.get("panel"), isOwner, privat);
  // Pembekuan berakhir otomatis saat waktunya lewat (api-contract bagian 13); `waktu` berdetak tiap saat.
  const dibekukanSampai = pembekuanSaya(undefined, waktu, detail.saya.dibekukanSampai);

  // Layar edit pengaturan: hanya Owner (server juga menolak selain Owner).
  if (layar === "edit" && isOwner) {
    return <FormGrup detail={detail} onBack={() => setLayar("detail")} onSave={async input => {
      const baruDetail = await ubahGrup(id, input, { token: accessToken });
      setHasil({ detail: baruDetail });
      setLayar("detail");
      setError("");
      setStatus("Pengaturan grup disimpan.");
    }} />;
  }

  // Layar minta gabung: hanya untuk Grup privat yang belum diikuti.
  if (layar === "minta" && privat && !detail.saya.isAnggota && !detail.saya.permintaanPending) {
    return <FormPermintaan group={detail} onBack={() => setLayar("detail")} onSend={async pesan => {
      await kirimPermintaan(id, pesan, { token: accessToken });
      setHasil({ detail: { ...detail, saya: { ...detail.saya, permintaanPending: true } } });
      setLayar("detail");
      setError("");
      setStatus("Permintaan terkirim. Tunggu keputusan pemilik.");
    }} />;
  }

  return (
    <>
      <TombolNavigasi href="/grup" className={styles.back}>Daftar grup</TombolNavigasi>
      <HeroGrup detail={detail} />
      {status && <p className={styles.notice} role="status">{status}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {dibekukanSampai && <p className={styles.notice} role="status">Anda dibekukan di Grup ini sampai {formatPembekuan.format(new Date(dibekukanSampai))} WIB. Anda tetap dapat melihat Grup.</p>}

      {detail.saya.isAnggota ? (
        <div className={styles.columns}>
          {/* Kolom kiri: panel Grup */}
          <div className={styles.stack}>
            <div className={styles.segmented} role="group" aria-label="Bagian Grup">
              {panelAnggotaTersimpan.map(item => (
                <button key={item.id} type="button" aria-pressed={panel === item.id} onClick={() => setPanel(item.id)}>{item.label}</button>
              ))}
            </div>
            {panel === "meja" && <MejaPanelApi grupId={id} bolehBuka={detail.saya.bolehBukaMeja && !dibekukanSampai} />}
            {panel === "anggota" && <AnggotaPanelApi grupId={id} isOwner={isOwner} onBerubah={muatUlang} />}
            {panel === "rak" && <RakPanelApi grupId={id} isOwner={isOwner} />}
            {panel === "leaderboard" && <LeaderboardPanelApi grupId={id} />}
            {panel === "permintaan" && <PermintaanPanelApi grupId={id} onBerubah={muatUlang} />}
            {isOwner && panel === "moderasi" && <ModerasiPanelApi grupId={id} />}
            {isOwner && panel === "undangan" && detail.inviteCode && <UndanganPanel kode={detail.inviteCode} />}
          </div>

          {/* Kolom kanan: akses Host dan Owner/keanggotaan */}
          <aside className={styles.stack} aria-label="Akses grup saya">
            {detail.saya.bolehBukaMeja && !dibekukanSampai && (
              <section className="retro-panel" aria-labelledby="grup-akses-meja-title">
                <h2 id="grup-akses-meja-title" className="panel-title">Akses pemandu</h2>
                <div className={styles.panelBody}>
                  <p>Anda memiliki izin untuk membuka Meja di Grup ini.</p>
                  <Link className={styles.primary} href={`/grup/${id}/meja/baru`}>+ Buka Meja</Link>
                </div>
              </section>
            )}
            {isOwner ? (
              <section className="retro-panel" aria-labelledby="grup-owner-title">
                <h2 id="grup-owner-title" className="panel-title">Panel pemilik</h2>
                <div className={styles.panelBody}>
                  {privat && <button className={styles.secondary} type="button" aria-pressed={panel === "permintaan"} onClick={() => setPanel("permintaan")}>Permintaan bergabung</button>}
                  <button className={styles.secondary} type="button" aria-pressed={panel === "undangan"} onClick={() => setPanel("undangan")}>Undang teman</button>
                  <button className={styles.secondary} type="button" aria-pressed={panel === "moderasi"} onClick={() => setPanel("moderasi")}>Laporan & pembekuan</button>
                  <button className={styles.secondary} type="button" onClick={() => { setStatus(""); setLayar("edit"); }}>Pengaturan grup</button>
                </div>
              </section>
            ) : (
              <section className="retro-panel" aria-labelledby="grup-saya-membership-title">
                <h2 id="grup-saya-membership-title" className="panel-title">Keanggotaan saya</h2>
                <div className={styles.panelBody}>
                  <p>Anda dapat melihat daftar anggota grup ini.</p>
                  {/* Keluar grup: minta konfirmasi dulu */}
                  {confirmLeave ? <div className={styles.actions}>
                    <button type="button" className={styles.danger} disabled={proses} onClick={() => jalankan(async () => {
                      await hapusAnggotaGrup(id, profil.id, { token: accessToken });
                      setConfirmLeave(false);
                      muatUlang();
                    }, "Anda telah keluar dari Grup.")}>{proses ? "Memproses…" : "Ya, keluar"}</button>
                    <button type="button" className={styles.secondary} disabled={proses} onClick={() => setConfirmLeave(false)}>Batal</button>
                  </div> : <button type="button" className={styles.secondary} onClick={() => setConfirmLeave(true)}>Keluar dari grup</button>}
                </div>
              </section>
            )}
          </aside>
        </div>
      ) : (
        /* Bukan anggota: gabung langsung (publik) atau minta gabung (privat) */
        <section className="retro-panel" aria-labelledby="grup-bergabung-title">
          <h2 id="grup-bergabung-title" className="panel-title">{detail.visibilitas === "publik" ? "Bergabung langsung" : "Akses anggota"}</h2>
          <div className={styles.panelBody}>
            <p>{detail.visibilitas === "publik" ? "Bergabunglah untuk melihat daftar anggota dan mengikuti Meja di Grup ini." : "Kirim perkenalan singkat agar pemilik Grup dapat meninjau permintaan Anda."}</p>
            {detail.saya.permintaanPending ? <p className={styles.feedback} role="status">Permintaan terkirim · Menunggu pemilik</p>
              : detail.visibilitas === "publik" ? (
                <button type="button" className={styles.primary} disabled={proses} onClick={() => jalankan(async () => {
                  setHasil({ detail: await gabungGrupApi(id, { token: accessToken }) });
                  setPanel("anggota");
                }, "Anda sudah bergabung dengan Grup ini.")}>{proses ? "Bergabung…" : "Bergabung dengan Grup"}</button>
              ) : (
                <button type="button" className={styles.primary} onClick={() => { setStatus(""); setLayar("minta"); }}>Ajukan permintaan bergabung</button>
              )}
          </div>
        </section>
      )}
    </>
  );
}

function DetailGrup({ group, panel, status, onPanel, onBack, onJoin, onRequest, onEdit, onLeave, onBukaMeja, onUpdate }: {
  group: GrupPreviewData;
  panel: Panel;
  status: string;
  onPanel: (panel: Panel) => void;
  onBack: () => void;
  onJoin: () => void;
  onRequest: () => void;
  onEdit: () => void;
  onLeave: () => void;
  onBukaMeja: () => void;
  onUpdate: UpdateGrup;
}) {
  const { detail } = group;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const isOwner = detail.saya.peran === "owner";
  const privat = detail.visibilitas === "privat";
  const pending = group.permintaan.filter(item => item.status === "pending").length;
  const reports = group.laporan.filter(item => item.status !== "selesai").length;
  const waktu = useWaktuMeja();
  const dibekukanSampai = pembekuanSaya(group, waktu);

  return (
    <>
      <TombolNavigasi onClick={onBack} className={styles.back}>Daftar grup</TombolNavigasi>
      <HeroGrup detail={detail} />
      {status && <p className={styles.notice} role="status">{status}</p>}
      {dibekukanSampai && <p className={styles.notice} role="status">Anda dibekukan di Grup ini sampai {formatPembekuan.format(new Date(dibekukanSampai))} WIB. Anda tetap dapat melihat Grup dan Rak.</p>}
      {detail.saya.isAnggota ? (
        <div className={styles.columns}>
          <div className={styles.stack}>
            <div className={styles.segmented} role="group" aria-label="Bagian Grup">
              {memberPanels.map(item => (
                <button key={item.id} type="button" aria-pressed={panel === item.id} onClick={() => onPanel(item.id)}>{item.label}</button>
              ))}
            </div>
            {panel === "meja" && <><AgendaPanel group={group} /><AgendaPanel group={group} riwayat /></>}
            {panel === "rak" && <RakPanel group={group} onUpdate={onUpdate} />}
            {panel === "leaderboard" && <LeaderboardPanel group={group} />}
            {panel === "anggota" && <AnggotaPanel group={group} onUpdate={onUpdate} />}
            {isOwner && privat && panel === "permintaan" && <PermintaanPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "moderasi" && <ModerasiPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "undangan" && detail.inviteCode && <UndanganPanel kode={detail.inviteCode} />}
          </div>
          <aside className={styles.stack} aria-label="Akses grup saya">
            {detail.saya.bolehBukaMeja && !dibekukanSampai && (
              <section className="retro-panel" aria-labelledby="grup-akses-meja-title">
                <h2 id="grup-akses-meja-title" className="panel-title">Akses pemandu</h2>
                <div className={styles.panelBody}>
                  <p>Anda memiliki izin untuk membuka Meja di Grup ini.</p>
                  <button type="button" className={styles.primary} onClick={onBukaMeja}>+ Buka Meja</button>
                </div>
              </section>
            )}
            {isOwner ? (
              <section className="retro-panel" aria-labelledby="grup-owner-title">
                <h2 id="grup-owner-title" className="panel-title">Panel pemilik</h2>
                <div className={styles.panelBody}>
                  {privat && <button className={styles.secondary} type="button" aria-pressed={panel === "permintaan"} onClick={() => onPanel("permintaan")}>Permintaan bergabung ({pending})</button>}
                  <button className={styles.secondary} type="button" aria-pressed={panel === "moderasi"} onClick={() => onPanel("moderasi")}>Moderasi ({reports})</button>
                  <button className={styles.secondary} type="button" aria-pressed={panel === "undangan"} onClick={() => onPanel("undangan")}>Undang teman</button>
                  <button className={styles.secondary} type="button" onClick={onEdit}>Pengaturan grup</button>
                </div>
              </section>
            ) : (
              <section className="retro-panel" aria-labelledby="grup-saya-membership-title">
                <h2 id="grup-saya-membership-title" className="panel-title">Keanggotaan saya</h2>
                <div className={styles.panelBody}>
                  <p>Anda dapat melihat agenda, Rak, dan daftar anggota grup ini.</p>
                  {confirmLeave ? <div className={styles.actions}>
                    <button type="button" className={styles.danger} onClick={() => { setConfirmLeave(false); onLeave(); }}>Ya, keluar</button>
                    <button type="button" className={styles.secondary} onClick={() => setConfirmLeave(false)}>Batal</button>
                  </div> : <button type="button" className={styles.secondary} onClick={() => setConfirmLeave(true)}>Keluar dari grup</button>}
                </div>
              </section>
            )}
          </aside>
        </div>
      ) : (
        <div className={styles.columns}>
          <section className="retro-panel" aria-labelledby="grup-bergabung-title">
            <h2 id="grup-bergabung-title" className="panel-title">{detail.visibilitas === "publik" ? "Bergabung langsung" : "Akses anggota"}</h2>
            <div className={styles.panelBody}>
              <p>{detail.visibilitas === "publik" ? "Bergabunglah untuk melihat Rak, peringkat Grup, dan daftar anggota." : "Kirim perkenalan singkat agar pemilik Grup dapat meninjau permintaan Anda."}</p>
              {detail.saya.permintaanPending ? <p className={styles.feedback} role="status">Permintaan terkirim · Menunggu pemilik</p> : (
                <button type="button" className={styles.primary} onClick={detail.visibilitas === "publik" ? onJoin : onRequest}>
                  {detail.visibilitas === "publik" ? "Bergabung dengan Grup" : "Ajukan permintaan bergabung"}
                </button>
              )}
            </div>
          </section>
          {detail.visibilitas === "publik" && <AgendaPanel group={group} />}
        </div>
      )}
    </>
  );
}

export function GrupPreview() {
  return <Suspense fallback={<p role="status">Memuat grup…</p>}><GrupDariUrl /></Suspense>;
}

function GrupDariUrl() {
  const params = useSearchParams();
  const id = Id.safeParse(params.get("grup"));
  if (id.success) return <DetailGrupTersimpan key={id.data} id={id.data} baru={params.get("dibuat") === "1"} />;
  return <IsiGrup />;
}

function IsiGrup() {
  const { mejaTerbit, terbitkanMeja } = useMejaPreview();
  const { groups: grupContoh, setGroups, gabungGrup } = useGrupPreview();
  const { accessToken } = useStudyPreview();
  const groups = accessToken ? [] : grupContoh;
  const router = useRouter();
  const waktu = useWaktuMeja();
  const [view, setView] = useState<View>({ layar: "daftar" });
  const [status, setStatus] = useState("");

  function show(next: View) {
    setView(next);
    window.scrollTo(0, 0);
  }

  function open(id: string, panel: Panel = "meja") {
    setStatus("");
    show({ layar: "detail", id, panel });
  }

  function join(id: string) {
    gabungGrup(id);
    open(id);
    setStatus("Anda sudah bergabung dengan grup contoh.");
  }

  async function joinCode(kode: string): Promise<string | null> {
    const found = groups.find(item => item.kodeContoh === kode);
    if (found) {
      window.history.replaceState(null, "", "/grup");
      if (found.detail.saya.isAnggota) open(found.detail.id);
      else join(found.detail.id);
      return null;
    }
    try {
      const grup = await gabungLewatKode(kode, { token: accessToken });
      router.replace(`/grup?grup=${grup.id}`);
      return null;
    } catch (err) {
      return pesanGagalGrup(err);
    }
  }

  const group = "id" in view ? groups.find(item => item.detail.id === view.id) : undefined;
  if (!group) {
    return <DaftarGrup groups={groups} onOpen={open} onJoinCode={joinCode} />;
  }

  const id = group.detail.id;
  const update: UpdateGrup = apply => setGroups(current => current.map(item => item.detail.id === id ? apply(item) : item));

  if (view.layar === "buka-meja" && group.detail.saya.isAnggota && group.detail.saya.bolehBukaMeja && !pembekuanSaya(group, waktu)) {
    return <BukaMejaForm key={id} group={group} onBack={() => open(id)} onTerbit={(meja) => {
      if (pembekuanSaya(group, Date.now())) return;
      terbitkanMeja(meja);
      show({ layar: "meja-terbit", id, mejaId: meja.detail.id });
    }} />;
  }

  if (view.layar === "meja-terbit") {
    const meja = mejaTerbit.find((item) => item.detail.id === view.mejaId);
    if (meja) return <MejaTerbit meja={meja} group={group} onBack={() => open(id)} />;
  }

  if (view.layar === "edit" && group.detail.saya.peran === "owner") {
    return <FormGrup detail={group.detail} onBack={() => open(id)} onSave={input => {
      update(current => ({ ...current, detail: { ...current.detail, ...input, deskripsi: input.deskripsi ?? null } }));
      open(id);
      setStatus("Pengaturan grup contoh disimpan.");
    }} />;
  }

  if (view.layar === "minta" && !group.detail.saya.isAnggota && !group.detail.saya.permintaanPending) {
    // Grup contoh: pesan tidak dikirim ke server, cukup tandai permintaan pending.
    return <FormPermintaan group={group.detail} onBack={() => open(id)} onSend={() => {
      update(current => ({ ...current, detail: { ...current.detail, saya: { ...current.detail.saya, permintaanPending: true } } }));
      open(id);
    }} />;
  }

  return (
    <DetailGrup
      key={id}
      group={group}
      panel={view.layar === "detail" ? view.panel : "meja"}
      status={status}
      onPanel={panel => open(id, panel)}
      onBack={() => { setStatus(""); show({ layar: "daftar" }); }}
      onJoin={() => join(id)}
      onRequest={() => show({ layar: "minta", id })}
      onEdit={() => show({ layar: "edit", id })}
      onBukaMeja={() => show({ layar: "buka-meja", id })}
      onLeave={() => {
        update(current => {
          const anggota = current.anggota.filter(item => item.profil.id !== akunContoh.id);
          return { ...current, anggota, detail: { ...current.detail, jumlahAnggota: anggota.length, saya: keanggotaanPengunjung } };
        });
        open(id);
        setStatus("Anda keluar dari grup contoh.");
      }}
      onUpdate={update}
    />
  );
}

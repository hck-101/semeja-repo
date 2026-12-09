"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Sesi, type Topik } from "@/contracts/akun";
import { formatTimer } from "@/contracts/clock";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import { useWaktuMeja } from "../_meja/use-waktu-meja";
import { durasiBelajar } from "./preview-data";
import { useStudyPreview } from "./study-preview";
import { bacaTimer, simpanTimer, type TimerRound, type TimerSettings, type TimerStorage } from "./timer-storage";
import styles from "./study.module.css";

type ActiveSession = {
  screen: "running";
  sesi: Sesi;
  putaran: TimerRound;
};

type Istirahat = Extract<TimerStorage, { screen: "rest" }>;
type TimerView = { screen: "loading" | "load-failed" | "ready" | "setup" } | ActiveSession | Istirahat
  | { screen: "done"; nama: string; durasiDetik: number };

const preset: TimerSettings = { mode: "pomodoro", fokus: 25, istirahat: 5, siklus: 4 };

function AturDurasi({ settings, onSave, onCancel }: {
  settings: TimerSettings;
  onSave: (value: TimerSettings) => void;
  onCancel: () => void;
}) {
  const [mode, setMode] = useState(settings.mode);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    onSave(mode === "pomodoro" ? preset : {
      mode,
      fokus: Number(fields.get("fokus")),
      istirahat: Number(fields.get("istirahat")),
      siklus: Number(fields.get("siklus")),
    });
  }

  return (
    <div className={styles.narrow}>
      <h1 className="page-title">Atur durasi</h1>
      <section className="retro-panel" aria-labelledby="timer-settings-title">
        <h2 className="panel-title" id="timer-settings-title">Pengaturan Pomodoro</h2>
        <form className={styles.form} method="post" onSubmit={submit}>
          <div className={styles.segmented} role="group" aria-label="Mode timer">
            <button type="button" aria-pressed={mode === "pomodoro"} onClick={() => setMode("pomodoro")}>Pomodoro 25/5</button>
            <button type="button" aria-pressed={mode === "kustom"} onClick={() => setMode("kustom")}>Kustom</button>
          </div>
          {mode === "pomodoro" ? (
            <p className={styles.muted}>25 menit fokus, 5 menit istirahat, 4 siklus.</p>
          ) : (
            <div className={styles.formFields}>
              <label className={styles.field}>Waktu fokus (menit)
                <input name="fokus" type="number" min={1} max={600} defaultValue={settings.mode === "kustom" ? settings.fokus : 30} required />
              </label>
              <label className={styles.field}>Istirahat (menit)
                <input name="istirahat" type="number" min={1} max={120} defaultValue={settings.istirahat} required />
              </label>
              <label className={styles.field}>Siklus
                <input name="siklus" type="number" min={1} defaultValue={settings.siklus} required />
              </label>
            </div>
          )}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary}>Simpan durasi</button>
            <TombolNavigasi onClick={onCancel}>Kembali</TombolNavigasi>
          </div>
        </form>
      </section>
    </div>
  );
}

function JamFokus({ detik, settings, topik, urutan, istirahat, aksi }: {
  detik: number;
  settings: TimerSettings;
  topik: Topik | null;
  urutan?: number;
  istirahat?: boolean;
  aksi?: ReactNode;
}) {
  const mode = settings.mode === "pomodoro" ? "Pomodoro" : "Durasi kustom";
  return (
    <section className={`retro-panel ${styles.clockPanel}`} aria-labelledby="timer-clock-title">
      <h2 className="panel-title" id="timer-clock-title">{mode}</h2>
      <div className={`timer-preview ${styles.clockBody}`}>
        <div className={`timer-face ${styles.clockFace}`}>
          <span>{istirahat ? "Waktu istirahat" : "Waktu fokus"}</span>
          <time className={`timer-digits ${detik >= 3600 ? styles.longTime : ""}`} dateTime={`PT${detik}S`}
            role="timer" aria-label={istirahat ? "Sisa waktu istirahat" : "Sisa waktu fokus"}>
            {formatTimer(detik)}
          </time>
        </div>
        <div className={styles.clockInfo}>
          <p className={styles.clockTopic}>{topik?.nama ?? (urutan ? "Topik dihapus" : "Pilih topik belajar")}</p>
          <p>{settings.fokus} menit fokus · {settings.istirahat} menit istirahat</p>
          {urutan && <p>Siklus {urutan} dari {settings.siklus}</p>}
        </div>
      </div>
      {aksi}
    </section>
  );
}

export function TimerPreview() {
  const { profil, accessToken, topik, topikAktif, pilihTopik, setSesi } = useStudyPreview();
  const userId = profil.id;
  const [settings, setSettings] = useState(preset);
  const [view, setView] = useState<TimerView>({ screen: "loading" });
  const [terakhir, setTerakhir] = useState<Sesi | "gagal" | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const requestPending = useRef(false);
  const waktu = useWaktuMeja();
  const batas = view.screen === "running"
    ? Date.parse(view.sesi.mulaiAt) + (view.sesi.durasiRencanaMenit ?? view.putaran.pengaturan.fokus) * 60_000
    : view.screen === "rest" ? view.sampai : null;
  const remaining = batas !== null && waktu > 0 ? Math.max(0, Math.ceil((batas - waktu) / 1000)) : 0;

  useEffect(() => {
    if (view.screen !== "loading") return;
    const controller = new AbortController();
    requestAkun("/api/sessions/active", Sesi.nullable(), { token: accessToken, signal: controller.signal })
      .then((aktif) => {
        if (controller.signal.aborted) return;
        const tersimpan = bacaTimer(userId);
        if (aktif) {
          const sebelumnya = tersimpan?.screen === "running" && tersimpan.sesiId === aktif.id ? tersimpan.putaran : null;
          const pengaturan = {
            ...(sebelumnya?.pengaturan ?? { ...preset, siklus: 1 }),
            mode: aktif.mode ?? preset.mode,
            fokus: aktif.durasiRencanaMenit ?? preset.fokus,
          };
          const putaran = { topikId: aktif.topicId, urutan: sebelumnya?.urutan ?? 1, pengaturan };
          setSettings(putaran.pengaturan);
          if (aktif.topicId) pilihTopik(aktif.topicId);
          setView({ screen: "running", sesi: aktif, putaran });
        } else if (tersimpan?.screen === "rest") {
          setSettings(tersimpan.putaran.pengaturan);
          setView(tersimpan);
        } else {
          simpanTimer(userId, null);
          setView({ screen: "ready" });
        }
      })
      .catch(() => { if (!controller.signal.aborted) setView({ screen: "load-failed" }); });
    return () => controller.abort();
  }, [accessToken, pilihTopik, userId, view.screen]);

  useEffect(() => {
    if (view.screen !== "ready") return;
    const controller = new AbortController();
    requestAkun("/api/sessions/latest", Sesi.nullable(), { token: accessToken, signal: controller.signal })
      .then((sesi) => { if (!controller.signal.aborted) setTerakhir(sesi); })
      .catch(() => { if (!controller.signal.aborted) setTerakhir((sebelumnya) => sebelumnya ?? "gagal"); });
    return () => controller.abort();
  }, [accessToken, view.screen]);

  async function start(putaran: TimerRound) {
    if (!putaran.topikId || requestPending.current) return;
    requestPending.current = true;
    setPending(true);
    setError("");
    const { mode, fokus } = putaran.pengaturan;
    try {
      const aktif = await requestAkun("/api/sessions", Sesi, {
        token: accessToken, method: "POST", body: { topicId: putaran.topikId, mode, durasiRencanaMenit: fokus },
      });
      simpanTimer(userId, { screen: "running", sesiId: aktif.id, putaran });
      setView({ screen: "running", sesi: aktif, putaran });
    } catch (error) {
      if (error instanceof AkunApiError && error.code === "SESSION_ALREADY_ACTIVE") setView({ screen: "loading" });
      else setError(error instanceof AkunApiError ? error.message : "Timer belum dapat dimulai. Coba lagi.");
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  }

  const finish = useCallback(async ({ sesi: aktif, putaran }: ActiveSession, otomatis: boolean) => {
    if (requestPending.current) return;
    requestPending.current = true;
    setPending(true);
    setError("");
    try {
      const selesai = await requestAkun(`/api/sessions/${aktif.id}/stop`, Sesi, { token: accessToken, method: "POST" });
      const topikSesi = topik.find(item => item.id === selesai.topicId);
      const durasiDetik = selesai.durasiDetik ?? 0;
      if (topikSesi) setSesi(current => [...current, { topik: topikSesi, durasiDetik }]);
      setTerakhir(selesai);

      if (otomatis && topikSesi && putaran.urutan < putaran.pengaturan.siklus && selesai.selesaiAt) {
        const rehat: Istirahat = {
          screen: "rest",
          sampai: Date.parse(selesai.selesaiAt) + putaran.pengaturan.istirahat * 60_000,
          putaran,
        };
        simpanTimer(userId, rehat);
        setView(rehat);
      } else {
        simpanTimer(userId, null);
        setView({ screen: "done", nama: topikSesi?.nama ?? "Topik dihapus", durasiDetik });
      }
    } catch (error) {
      if (error instanceof AkunApiError && error.code === "SESSION_NOT_ACTIVE") setView({ screen: "loading" });
      else setError(error instanceof AkunApiError ? error.message : "Sesi belum dapat disimpan. Coba lagi.");
    } finally {
      requestPending.current = false;
      setPending(false);
    }
  }, [accessToken, setSesi, topik, userId]);

  const waktuHabis = view.screen === "running" && waktu > 0 && remaining === 0;
  useEffect(() => {
    if (view.screen !== "running" || !waktuHabis || error) return;
    const timer = window.setTimeout(() => { void finish(view, true); }, 0);
    return () => window.clearTimeout(timer);
  }, [error, finish, view, waktuHabis]);

  if (view.screen === "loading" || view.screen === "load-failed") {
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">Timer pribadi</h1>
        {view.screen === "loading" ? <p role="status">Memeriksa sesi belajar mandiri…</p> : (
          <div className={styles.actions}>
            <p role="alert" className={styles.error}>Sesi belajar mandiri gagal dimuat.</p>
            <button type="button" className={styles.secondary} onClick={() => setView({ screen: "loading" })}>Coba lagi</button>
          </div>
        )}
      </div>
    );
  }

  if (view.screen === "setup") {
    return <AturDurasi settings={settings} onCancel={() => setView({ screen: "ready" })} onSave={value => {
      setSettings(value);
      setView({ screen: "ready" });
    }} />;
  }

  if (view.screen === "done") {
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">Fokus tersimpan</h1>
        <section className={styles.successCard} aria-label="Ringkasan sesi">
          <p className={styles.eyebrow}>Sesi selesai</p>
          <h2>{view.nama}</h2>
          <p>{durasiBelajar(view.durasiDetik)} belajar mandiri</p>
        </section>
        <div className={styles.actions}>
          <Link href="/profil" className={styles.primary}>Lihat statistik</Link>
          <TombolNavigasi onClick={() => setView({ screen: "ready" })}>Kembali ke Timer</TombolNavigasi>
        </div>
      </div>
    );
  }

  if (view.screen === "running" || view.screen === "rest") {
    const topikSesi = topik.find(item => item.id === view.putaran.topikId) ?? null;
    const istirahat = view.screen === "rest";
    return (
      <>
        <div className={styles.heading}>
          <div>
            <h1 className="page-title">{istirahat ? "Waktu istirahat" : "Sedang fokus"}</h1>
            <p>{topikSesi?.nama ?? "Topik dihapus"} · Belajar mandiri</p>
          </div>
        </div>
        <div className={styles.runningLayout}>
          <JamFokus detik={remaining} topik={topikSesi} settings={view.putaran.pengaturan} urutan={view.putaran.urutan} istirahat={istirahat} />
          <div className={styles.runningDetails}>
            {error && <p className={styles.error} role="alert">{error}</p>}
            {view.screen === "rest" ? (
              <>
                <p className={styles.notice}>Fokus tersimpan. Saat siap, mulai siklus berikutnya.</p>
                <button type="button" className={styles.primary} disabled={pending || !topikSesi}
                  onClick={() => start({ ...view.putaran, urutan: view.putaran.urutan + 1 })}>
                  {pending ? "Memulai…" : remaining > 0 ? "Lewati istirahat" : "Mulai siklus berikutnya"}
                </button>
                <button type="button" className={styles.secondary} disabled={pending} onClick={() => {
                  simpanTimer(userId, null);
                  setError("");
                  setView({ screen: "ready" });
                }}>Akhiri rangkaian</button>
              </>
            ) : (
              <button type="button" className={styles.primary} disabled={pending}
                onClick={() => finish(view, waktuHabis)}>{pending ? "Menyimpan…" : "Akhiri dan simpan"}</button>
            )}
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Timer pribadi</h1>
          <p>Belajar mandiri</p>
        </div>
        <Link className={styles.secondary} href="/profil">Lihat statistik</Link>
      </header>
      <div className={styles.timerLayout}>
        <JamFokus detik={settings.fokus * 60} topik={topikAktif} settings={settings} aksi={
          <div className={styles.timerActions}>
            <div className={styles.actions}>
              <button type="button" className={styles.primary} disabled={pending || !topikAktif}
                onClick={() => start({ topikId: topikAktif?.id ?? null, pengaturan: settings, urutan: 1 })}>
                {pending ? "Memulai…" : "Mulai timer"}
              </button>
              <button type="button" className={styles.secondary} disabled={pending} onClick={() => setView({ screen: "setup" })}>Ubah durasi</button>
            </div>
            {error && <p className={styles.error} role="alert">{error}</p>}
          </div>
        } />
        <aside className={styles.timerOptions} aria-label="Pilihan topik dan ringkasan belajar">
          <section className="retro-panel" aria-labelledby="timer-topics-title">
            <h2 className="panel-title" id="timer-topics-title">Topik belajar</h2>
            <div className={styles.topicChoices} role="group" aria-label="Pilih topik timer">
              {topik.length === 0 && <p className={styles.muted}>Tambahkan topik untuk mulai belajar.</p>}
              {topik.map(item => {
                const selected = item.id === topikAktif?.id;
                return (
                  <button key={item.id} type="button" className={styles.topicRow} aria-pressed={selected} onClick={() => pilihTopik(item.id)}>
                    <span className={styles.topicMark} style={{ backgroundColor: item.warna }} aria-hidden="true">{selected ? "✓" : "▸"}</span>
                    <span>{item.nama}</span>
                    {selected && <small>Dipilih</small>}
                  </button>
                );
              })}
              <Link className={styles.secondary} href="/topik">Kelola topik</Link>
            </div>
          </section>
        </aside>
        {terakhir && (
          <section className={`retro-panel ${styles.recent}`} aria-labelledby="recent-title">
            <h2 className="panel-title" id="recent-title">Sesi terakhir</h2>
            {terakhir === "gagal" ? <p role="alert">Sesi terakhir gagal dimuat.</p> : (
              <p>{topik.find(item => item.id === terakhir.topicId)?.nama ?? "Topik dihapus"}
                <span>{durasiBelajar(terakhir.durasiDetik ?? 0)}</span>
              </p>
            )}
          </section>
        )}
      </div>
    </>
  );
}

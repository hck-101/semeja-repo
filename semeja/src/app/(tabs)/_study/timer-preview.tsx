"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { z } from "zod";
import type { MulaiSesiBody, Topik } from "@/contracts/akun";
import { formatTimer } from "@/contracts/clock";
import { durasiBelajar, statistikContoh, type SesiPreview } from "./preview-data";
import { useStudyPreview } from "./study-preview";
import styles from "./study.module.css";

type RencanaSesi = z.infer<typeof MulaiSesiBody>;

type TimerSettings = {
  mode: RencanaSesi["mode"];
  fokus: number;
  istirahat: number;
  siklus: number;
};

type ActiveSession = {
  screen: "running";
  topik: Topik;
  rencana: RencanaSesi;
  deadline: number;
};

type TimerView = { screen: "ready" | "setup" } | ActiveSession | { screen: "done"; hasil: SesiPreview };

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
            <button type="button" className={styles.secondary} onClick={onCancel}>Kembali</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function JamFokus({ detik, settings, topik, berjalan, onSettings }: {
  detik: number;
  settings: TimerSettings;
  topik: Topik | null;
  berjalan?: boolean;
  onSettings?: () => void;
}) {
  const mode = settings.mode === "pomodoro" ? "Pomodoro" : "Durasi kustom";
  return (
    <section className={`retro-panel ${styles.clockPanel}`} aria-labelledby="timer-clock-title">
      <h2 className="panel-title" id="timer-clock-title">{mode}</h2>
      <div className={`timer-preview ${styles.clockBody}`}>
        <div className={`timer-face ${styles.clockFace}`}>
          <span>Waktu fokus</span>
          <time className={`timer-digits ${detik >= 3600 ? styles.longTime : ""}`} dateTime={`PT${detik}S`}>
            {formatTimer(detik)}
          </time>
        </div>
        <div className={styles.clockInfo}>
          <p className={styles.clockTopic}>{topik?.nama ?? "Pilih topik belajar"}</p>
          <p>{settings.fokus} menit fokus · {settings.istirahat} menit istirahat</p>
          {berjalan ? <p>Siklus 1 dari {settings.siklus}</p> : (
            <button className={styles.inlineButton} onClick={onSettings}>Ubah durasi</button>
          )}
        </div>
      </div>
    </section>
  );
}

export function TimerPreview() {
  const { topik, topikAktif, pilihTopik, sesi, setSesi } = useStudyPreview();
  const [settings, setSettings] = useState(preset);
  const [view, setView] = useState<TimerView>({ screen: "ready" });
  const [remaining, setRemaining] = useState(0);
  const activeDeadline = useRef<number | null>(null);

  const finish = useCallback((active: ActiveSession) => {
    if (activeDeadline.current !== active.deadline) return;
    activeDeadline.current = null;
    const left = Math.max(0, Math.ceil((active.deadline - Date.now()) / 1000));
    const hasil = { topik: active.topik, durasiDetik: active.rencana.durasiRencanaMenit * 60 - left };
    setSesi(current => [...current, hasil]);
    setView({ screen: "done", hasil });
  }, [setSesi]);

  useEffect(() => {
    if (view.screen !== "running") return;
    const active = view;
    const timer = window.setInterval(() => {
      const next = Math.max(0, Math.ceil((active.deadline - Date.now()) / 1000));
      setRemaining(next);
      if (next === 0) finish(active);
    }, 250);
    return () => window.clearInterval(timer);
  }, [view, finish]);

  function start() {
    if (!topikAktif) return;
    const rencana: RencanaSesi = { topicId: topikAktif.id, mode: settings.mode, durasiRencanaMenit: settings.fokus };
    const detik = rencana.durasiRencanaMenit * 60;
    const deadline = Date.now() + detik * 1000;
    activeDeadline.current = deadline;
    setRemaining(detik);
    setView({ screen: "running", topik: topikAktif, rencana, deadline });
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
          <h2>{view.hasil.topik.nama}</h2>
          <p>{durasiBelajar(view.hasil.durasiDetik)} belajar solo</p>
        </section>
        <div className={styles.actions}>
          <Link href="/profil" className={styles.primary}>Lihat statistik</Link>
          <button type="button" className={styles.secondary} onClick={() => setView({ screen: "ready" })}>Kembali ke Timer</button>
        </div>
      </div>
    );
  }

  if (view.screen === "running") {
    return (
      <>
        <div className={styles.heading}>
          <div>
            <h1 className="page-title">Sedang fokus</h1>
            <p>{view.topik.nama} · Belajar solo</p>
          </div>
        </div>
        <div className={styles.runningLayout}>
          <JamFokus detik={remaining} topik={view.topik} settings={settings} berjalan />
          <div className={styles.runningDetails}>
            <p className={styles.notice}>Sesi pratinjau sedang berjalan. Durasi fokus akan muncul di statistik Solo.</p>
            <button type="button" className={styles.primary} onClick={() => finish(view)}>Akhiri dan simpan</button>
          </div>
        </div>
      </>
    );
  }

  const hari = statistikContoh("day", sesi, topik);
  const terakhir = sesi.at(-1) ?? { topik: { nama: "English" }, durasiDetik: 1500 };

  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Timer pribadi</h1>
          <p>Belajar solo · Pratinjau</p>
        </div>
        <Link className={styles.secondary} href="/profil">Lihat statistik</Link>
      </header>
      <div className={styles.timerLayout}>
        <JamFokus detik={settings.fokus * 60} topik={topikAktif} settings={settings} onSettings={() => setView({ screen: "setup" })} />
        <aside className={styles.timerOptions} aria-label="Pilihan topik dan ringkasan belajar">
          <div className={styles.statsStrip}>
            <span>Total fokus hari ini</span>
            <strong>{durasiBelajar(hari.soloDetik)}</strong>
          </div>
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
        <button type="button" className={`${styles.primary} ${styles.startTimer}`} onClick={start} disabled={!topikAktif}>
          {settings.mode === "pomodoro" ? "Mulai Pomodoro" : "Mulai timer kustom"}
        </button>
        <section className={`retro-panel ${styles.recent}`} aria-labelledby="recent-title">
          <h2 className="panel-title" id="recent-title">Sesi terakhir</h2>
          <p>{terakhir.topik.nama} <span>{durasiBelajar(terakhir.durasiDetik)}</span></p>
        </section>
      </div>
    </>
  );
}

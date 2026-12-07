import type { Metadata } from "next";

export const metadata: Metadata = { title: "Timer" };

export default function TimerPage() {
  return (
    <>
      <h1 className="page-title">Timer pribadi</h1>
      <section className="retro-panel" aria-labelledby="pomodoro-title">
        <h2 className="panel-title" id="pomodoro-title">Pomodoro</h2>
        <div className="timer-preview">
          <div className="timer-face">
            <span>Waktu fokus</span>
            <time className="timer-digits" dateTime="PT25M">25:00</time>
          </div>
          <p>Istirahat 5 menit</p>
        </div>
      </section>
    </>
  );
}

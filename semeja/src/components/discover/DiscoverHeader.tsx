"use client";

type Props = {
  fetchState: "loading" | "success" | "error";
  totalMeja: number;
};

export function DiscoverHeader({ fetchState, totalMeja }: Props) {
  return (
    <header className="discover-map__header">
      <span aria-hidden="true" className="discover-map__brand-mark">S</span>
      <div className="discover-map__heading">
        <p className="discover-map__eyebrow">JELAJAH / MEJA</p>
        <h1>Peta Meja</h1>
        <p>Cari sesi dan teman belajar di kotamu.</p>
      </div>
      <p className="discover-map__count" aria-live="polite">
        <span className={`discover-map__status-dot discover-map__status-dot--${fetchState}`} />
        {fetchState === "loading" ? "Memuat Meja…" : <span className="tabular-nums">{totalMeja} MEJA</span>}
      </p>
    </header>
  );
}

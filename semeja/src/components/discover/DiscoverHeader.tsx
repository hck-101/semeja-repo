"use client";

type Props = {
  view: "peta" | "daftar";
  fetchState: "idle" | "loading" | "success" | "error";
  totalMeja: number;
  onViewChange: (view: "peta" | "daftar") => void;
};

export function DiscoverHeader({ view, fetchState, totalMeja, onViewChange }: Props) {
  return (
    <header className="discover-map__header">
      <div className="discover-map__heading">
        <h1>{view === "peta" ? "Peta Meja" : "Daftar Meja"}</h1>
      </div>
      <p className="discover-map__count" aria-live="polite">
        <span className={`discover-map__status-dot discover-map__status-dot--${fetchState}`} />
        {fetchState === "loading" ? "Memuat Meja…" : `${totalMeja} MEJA`}
      </p>
      <div className="discover-map__view-tabs" role="group" aria-label="Tampilan penemuan Meja">
        <button type="button" className="discover-map__view-tab" aria-pressed={view === "peta"} onClick={() => onViewChange("peta")}>Peta</button>
        <button type="button" className="discover-map__view-tab" aria-pressed={view === "daftar"} onClick={() => onViewChange("daftar")}>Daftar</button>
      </div>
    </header>
  );
}

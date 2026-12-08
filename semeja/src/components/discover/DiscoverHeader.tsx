"use client";

type Props = {
  fetchState: "idle" | "loading" | "success" | "error";
  totalMeja: number;
  // Tombol Peta/Daftar hanya dipasang pemanggil yang memang punya dua tampilan.
  view?: "peta" | "daftar";
  onViewChange?: (view: "peta" | "daftar") => void;
};

export function DiscoverHeader({ fetchState, totalMeja, view = "peta", onViewChange }: Props) {
  return (
    <header className="discover-map__header">
      <div className="discover-map__heading">
        <h1>{view === "peta" ? "Peta Meja" : "Daftar Meja"}</h1>
      </div>
      <p className="discover-map__count" aria-live="polite">
        <span className={`discover-map__status-dot discover-map__status-dot--${fetchState}`} />
        {fetchState === "loading" ? "Memuat Meja…" : <span className="tabular-nums">{totalMeja} MEJA</span>}
      </p>
      {onViewChange && (
        <div className="discover-map__view-tabs" role="group" aria-label="Tampilan penemuan Meja">
          <button type="button" className="discover-map__view-tab" aria-pressed={view === "peta"} onClick={() => onViewChange("peta")}>Peta</button>
          <button type="button" className="discover-map__view-tab" aria-pressed={view === "daftar"} onClick={() => onViewChange("daftar")}>Daftar</button>
        </div>
      )}
    </header>
  );
}

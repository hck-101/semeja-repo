import type { TampilanJelajah } from "./DiscoverViewSwitch";
import "./discover-list.css";
import "./discover-map.css";

export function DiscoverSkeleton({ tampilan }: { tampilan: TampilanJelajah }) {
  if (tampilan === "daftar") {
    return (
      <div className="discover-list discover-list__initial-loading" role="status" aria-label="Memuat daftar Meja">
        <p className="discover-list__eyebrow">JELAJAH / DAFTAR</p>
        <h1 className="page-title">Daftar Meja</h1>
        <div className="discover-list__filter-skeleton"><span /><span /><span /></div>
        <div className="discover-list__skeleton"><span /><span /><span /></div>
      </div>
    );
  }

  return (
    <section className="discover-map-shell" role="status" aria-label="Memuat peta Meja">
      <header className="discover-map__header">
        <span aria-hidden="true" className="discover-map__brand-mark">S</span>
        <div className="discover-map__heading">
          <p className="discover-map__eyebrow">JELAJAH / PETA</p>
          <h1>Peta Meja</h1>
        </div>
      </header>
      <div className="discover-map__stage">
        <div className="discover-map__canvas-loading" />
      </div>
    </section>
  );
}

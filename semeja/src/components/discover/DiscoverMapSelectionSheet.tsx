"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import type { MejaRingkas } from "@/contracts/meja";
import { ActiveSince } from "./ActiveSince";

export type Selection = {
  title: string;
  detail: string;
  meja: MejaRingkas[];
};

function formatTime(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}

function statusLabel(meja: MejaRingkas): string {
  if (meja.status === "terjadwal") return "Terjadwal";
  if (meja.status === "jeda") return "Sedang jeda";
  if (meja.status === "istirahat") return "Istirahat";
  return "Berlangsung";
}

export function DiscoverMapSelectionSheet({ selection, onClose }: { selection: Selection; onClose: () => void }) {
  return (
    <aside aria-label={`Daftar Meja di ${selection.title}`} className="discover-map__sheet">
      <div className="discover-map__sheet-header">
        <div>
          <p className="discover-map__eyebrow">SESI DI AREA</p>
          <h2>{selection.title}</h2>
          <p>{selection.detail}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup daftar Meja"
          className="discover-map__sheet-close"
        >
          Tutup
        </button>
      </div>
      <ul className="discover-map__session-list">
        {selection.meja.map((meja) => (
          <li key={meja.id} className="discover-map__session-card">
            <div className="discover-map__session-title">
              <p>{meja.grup.nama}</p>
              <span className={`discover-map__visibility discover-map__visibility--${meja.grup.visibilitas}`}>
                {meja.grup.visibilitas === "publik" ? "Publik" : "Privat"}
              </span>
            </div>
            <p className="discover-map__session-topic">{meja.mapel} · {meja.topik}</p>
            <p className="discover-map__session-meta">
            {meja.lokasi.tingkat === "persis" && `${formatTime(meja.mulaiRencana)} · `}{meja.jumlahHadir} hadir · {meja.jumlahGabung} bergabung
            {meja.aktifTerakhirAt && <> · <ActiveSince at={meja.aktifTerakhirAt} /></>}
            </p>
            <div className="discover-map__session-footer">
              <span className={`discover-map__session-status discover-map__session-status--${meja.status}`}>
                {statusLabel(meja)}
                {meja.aktivitasSekarang ? ` · ${meja.aktivitasSekarang.replaceAll("_", " ")}` : ""}
              </span>
              <TombolNavigasi href={`/meja/${meja.id}`} arah="maju">
                Lihat Meja
              </TombolNavigasi>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}

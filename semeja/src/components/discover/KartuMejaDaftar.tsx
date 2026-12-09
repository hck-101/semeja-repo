"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import type { MejaDiDaftar } from "@/contracts/discover";
import type { MejaRingkas } from "@/contracts/meja";
import { ActiveSince } from "./ActiveSince";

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

function distanceLabel(distance: number | null, approximate: boolean): string | null {
  if (distance === null) return null;
  const value = distance >= 1000 ? `${(distance / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km` : `${distance} m`;
  return `${approximate ? "±" : ""}${value}`;
}

function locationLabel(meja: MejaRingkas): string {
  if (meja.lokasi.tingkat === "area") return meja.lokasi.area.label;
  return meja.lokasi.tempat.nama;
}

function activityLabel(meja: MejaRingkas): string {
  if (meja.status === "terjadwal") return "Terjadwal";
  if (meja.status === "jeda") return "Sedang jeda";
  if (meja.status === "istirahat") return "Istirahat";
  return meja.aktivitasSekarang?.replaceAll("_", " ") ?? "Berlangsung";
}

/** Satu Meja di tampilan Daftar; dipakai daftar per Grup dan bagian "Sesuai minatmu". */
export function KartuMejaDaftar({ item, tampilkanGrup = false }: { item: MejaDiDaftar; tampilkanGrup?: boolean }) {
  const distance = distanceLabel(item.jarakMeter, item.jarakPerkiraan);
  const address = item.lokasi.tingkat === "persis" ? item.lokasi.tempat.alamat : null;
  return (
    <li className="discover-map__list-card">
      <div className="discover-map__list-card-top">
        <p className="discover-map__session-topic">{item.mapel} · {item.topik}</p>
        <span className={`discover-map__visibility discover-map__visibility--${item.grup.visibilitas}`}>
          {item.grup.visibilitas === "publik" ? "Publik" : "Privat"}
        </span>
      </div>
      {tampilkanGrup && <p className="discover-map__list-group-name">{item.grup.nama}</p>}
      <p className="discover-map__list-location">{locationLabel(item)}{distance ? ` · ${distance}` : ""}</p>
      {address && <p className="discover-map__list-address">{address}</p>}
      <p className="discover-map__session-meta">
        {item.lokasi.tingkat === "persis" && `${formatTime(item.mulaiRencana)} · `}{item.jumlahHadir} hadir · {item.jumlahGabung} bergabung
        {item.aktifTerakhirAt && <> · <ActiveSince at={item.aktifTerakhirAt} /></>}
      </p>
      <div className="discover-map__session-footer">
        <span className={`discover-map__session-status discover-map__session-status--${item.status}`}>
          {activityLabel(item)}
        </span>
        <TombolNavigasi href={`/meja/${item.id}`} arah="maju">Lihat Meja</TombolNavigasi>
      </div>
    </li>
  );
}

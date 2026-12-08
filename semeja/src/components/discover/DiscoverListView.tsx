"use client";

import Link from "next/link";
import type { DaftarRespons } from "@/contracts/discover";
import type { MejaRingkas } from "@/contracts/meja";
import { ActiveSince } from "./ActiveSince";

type Props = {
  data: DaftarRespons | null;
  fetchState: "idle" | "loading" | "success" | "error";
  message: string | null;
  moreMessage: string | null;
  isLoadingMore: boolean;
  hasSearchArea: boolean;
  onRetry?: () => void;
  onLoadMore?: () => void;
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

export function DiscoverListView({
  data,
  fetchState,
  message,
  moreMessage,
  isLoadingMore,
  hasSearchArea,
  onRetry,
  onLoadMore,
}: Props) {
  if (fetchState === "idle" && !hasSearchArea) {
    return (
      <div className="discover-map__list-notice">
        <p className="discover-map__notice-title">Cari Meja di sekitarmu</p>
        <p>Masukkan kecamatan atau aktifkan lokasi perangkat untuk mengurutkan dari yang terdekat.</p>
      </div>
    );
  }

  if (fetchState === "loading") {
    return (
      <div className="discover-map__list-skeleton" role="status" aria-label="Memuat daftar Meja">
        <span />
        <span />
        <span />
      </div>
    );
  }

  if (fetchState === "error") {
    return (
      <div className="discover-map__list-notice discover-map__list-notice--error" role="alert">
        <p className="discover-map__notice-title">Daftar Meja belum termuat</p>
        <p>{message}</p>
        {onRetry && <button type="button" onClick={onRetry} className="discover-map__action discover-map__action--cream">Coba lagi</button>}
      </div>
    );
  }

  if (!data || data.data.length === 0) {
    return (
      <div className="discover-map__list-notice">
        <p className="discover-map__notice-title">Belum ada Meja yang cocok.</p>
        <p>Coba kecamatan, waktu, atau minat lain.</p>
      </div>
    );
  }

  return (
    <div className="discover-map__list-content" aria-live="polite">
      {data.data.map(({ grup, meja }) => (
        <details className="discover-map__group-section" key={grup.id} open>
          <summary className="discover-map__group-heading">
            <h2>{grup.nama}</h2>
            <span>{grup.visibilitas === "publik" ? "Publik" : "Privat"} · {grup.jumlahAnggota} anggota</span>
          </summary>
          <ul className="discover-map__list-cards">
            {meja.map((item) => {
              const distance = distanceLabel(item.jarakMeter, item.jarakPerkiraan);
              const address = item.lokasi.tingkat === "persis" ? item.lokasi.tempat.alamat : null;
              return (
                <li className="discover-map__list-card" key={item.id}>
                  <div className="discover-map__list-card-top">
                    <p className="discover-map__session-topic">{item.mapel} · {item.topik}</p>
                    <span className={`discover-map__visibility discover-map__visibility--${item.grup.visibilitas}`}>
                      {item.grup.visibilitas === "publik" ? "Publik" : "Privat"}
                    </span>
                  </div>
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
                    <Link href={`/meja/${item.id}`} className="discover-map__session-link">Lihat Meja</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      ))}
      {moreMessage && <p className="discover-map__list-more-error" role="alert">{moreMessage}</p>}
      {data.nextCursor && onLoadMore && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={isLoadingMore}
          className="discover-map__action discover-map__action--cream discover-map__load-more"
        >
          {isLoadingMore ? "Memuat…" : "Muat Meja lainnya"}
        </button>
      )}
    </div>
  );
}

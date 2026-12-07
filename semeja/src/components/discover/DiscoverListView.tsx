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
  onRetry: () => void;
  onLoadMore: () => void;
  onUseLocation: () => void;
  onResetSearch: () => void;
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
  const value = distance >= 1000
    ? `${(distance / 1000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} km`
    : `${distance} m`;
  return `${approximate ? "±" : ""}${value}`;
}

function locationLabel(meja: MejaRingkas): string {
  if (meja.lokasi.tingkat === "area") return `Area ${meja.lokasi.area.kecamatan}`;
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
  onUseLocation,
  onResetSearch,
}: Props) {
  if (fetchState === "idle" && !hasSearchArea) {
    return (
      <div className="discover-list__notice">
        <p className="discover-list__notice-title">Tentukan area pencarian</p>
        <p>Masukkan kecamatan atau gunakan lokasi perangkat untuk melihat Meja terdekat.</p>
        <button type="button" onClick={onUseLocation} className="discover-list__button">
          Pakai lokasi saya
        </button>
      </div>
    );
  }

  if (fetchState === "loading") {
    return (
      <div className="discover-list__skeleton" role="status" aria-label="Memuat daftar Meja">
        <span />
        <span />
        <span />
      </div>
    );
  }

  if (fetchState === "error") {
    return (
      <div className="discover-list__notice discover-list__notice--error" role="alert">
        <p className="discover-list__notice-title">Daftar Meja belum termuat</p>
        <p>{message}</p>
        <button type="button" onClick={onRetry} className="discover-list__button">Coba lagi</button>
      </div>
    );
  }

  if (!data || data.data.length === 0) {
    return (
      <div className="discover-list__notice">
        <p className="discover-list__notice-title">Belum ada Meja yang cocok.</p>
        <p>Coba kecamatan, waktu, atau minat lain.</p>
        <button type="button" onClick={onResetSearch} className="discover-list__button">
          Ubah pencarian
        </button>
      </div>
    );
  }

  return (
    <div className="discover-list__content" aria-live="polite">
      {data.data.map(({ grup, meja }) => (
        <section className="discover-list__group" key={grup.id}>
          <header className="discover-list__group-heading">
            <h3>{grup.nama}</h3>
            <p>{grup.visibilitas === "publik" ? "Publik" : "Privat"} · {grup.jumlahAnggota} anggota</p>
          </header>
          <ul className="discover-list__cards">
            {meja.map((item) => {
              const distance = distanceLabel(item.jarakMeter, item.jarakPerkiraan);
              const address = item.lokasi.tingkat === "persis" ? item.lokasi.tempat.alamat : null;
              return (
                <li className="discover-list__card" key={item.id}>
                  <div className="discover-list__card-top">
                    <p className="discover-list__topic">{item.mapel} · {item.topik}</p>
                    <span className={`discover-list__visibility discover-list__visibility--${item.grup.visibilitas}`}>
                      {item.grup.visibilitas === "publik" ? "Publik" : "Privat"}
                    </span>
                  </div>
                  <p className="discover-list__location">
                    {locationLabel(item)}{distance ? ` · ${distance}` : ""}
                  </p>
                  {address && <p className="discover-list__address">{address}</p>}
                  <p className="discover-list__meta">
                    {formatTime(item.mulaiRencana)} · {item.jumlahHadir} hadir · {item.jumlahGabung} bergabung
                    {item.aktifTerakhirAt && <> · <ActiveSince at={item.aktifTerakhirAt} /></>}
                  </p>
                  <div className="discover-list__card-footer">
                    <span className={`discover-list__status discover-list__status--${item.status}`}>
                      {activityLabel(item)}
                    </span>
                    <Link href={`/meja/${item.id}`} className="discover-list__link">Lihat Meja</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {moreMessage && <p className="discover-list__more-error" role="alert">{moreMessage}</p>}
      {data.nextCursor && (
        <button
          type="button"
          onClick={onLoadMore}
          disabled={isLoadingMore}
          className="discover-list__button discover-list__load-more"
        >
          {isLoadingMore ? "Memuat…" : "Muat Meja lainnya"}
        </button>
      )}
    </div>
  );
}

"use client";

import type { DaftarRespons } from "@/contracts/discover";
import { KartuMejaDaftar } from "./KartuMejaDaftar";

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
        <p className="discover-map__notice-title">Cari Meja di sekitar Anda</p>
        <p>Cari berdasarkan minat, topik, atau daerah. Gunakan lokasi perangkat untuk mengurutkan dari yang terdekat.</p>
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
        <p>Coba daerah, waktu, atau minat lain.</p>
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
            {meja.map((item) => <KartuMejaDaftar key={item.id} item={item} />)}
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

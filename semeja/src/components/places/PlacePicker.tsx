"use client";

import type { Tempat } from "@/contracts/tempat";
import { usePlacePicker } from "./usePlacePicker";

type Props = {
  grupVisibilitas: "publik" | "privat";
  value: Tempat | null;
  onChange: (tempat: Tempat | null) => void;
  accessToken: string;
};

export function PlacePicker({ grupVisibilitas, value, onChange, accessToken }: Props) {
  const picker = usePlacePicker({ accessToken, grupVisibilitas, hasValue: value !== null, onChange });
  const { canSearch, searchState, suggestions, message, resolving } = picker;

  return (
    <div className="w-full max-w-xl space-y-2">
      <label htmlFor="place-search" className="block text-sm font-medium text-(--panel-text)">
        Lokasi Meja
      </label>

      {value ? (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-(--divider) bg-(--field) p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-(--panel-text)">{value.nama}</p>
            <p className="mt-1 line-clamp-2 text-sm text-(--panel-text-muted)">{value.alamat}</p>
          </div>
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-md border border-(--divider) px-3 text-sm font-medium text-(--panel-text) hover:bg-(--panel-alt) disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => onChange(null)}
            disabled={resolving}
          >
            Ganti
          </button>
        </div>
      ) : (
        <>
          <input
            id="place-search"
            type="search"
            autoComplete="off"
            value={picker.query}
            onChange={(event) => picker.changeQuery(event.target.value)}
            placeholder="Cari nama tempat atau alamat"
            aria-describedby="place-search-help place-search-status"
            aria-busy={searchState === "loading" || resolving}
            className="min-h-11 w-full rounded-md border border-(--divider) bg-(--field) px-3 py-2 text-sm text-(--panel-text) outline-none placeholder:text-(--panel-text-muted) focus:border-(--border) focus:ring-2 focus:ring-(--accent)"
          />
          <p id="place-search-help" className="text-xs text-(--panel-text-muted)">
            Cari tempat di Indonesia. Hasil peta dan alamat dari Geoapify dan OpenStreetMap.
          </p>

          {canSearch && message && (
            <div id="place-search-status" role="alert" className="space-y-2 text-sm text-(--panel-danger)">
              <p>{message}</p>
              {picker.canRetry && (
                <button
                  type="button"
                  className="min-h-11 rounded-md border border-(--divider) px-3 font-medium text-(--panel-text) hover:bg-(--panel-alt)"
                  onClick={picker.retry}
                  disabled={resolving}
                >
                  Coba lagi
                </button>
              )}
            </div>
          )}
          {canSearch && searchState === "loading" && <p id="place-search-status" role="status" className="text-sm text-(--panel-text-muted)">Mencari tempat…</p>}
          {canSearch && picker.dariCache && (
            <p role="status" className="text-sm text-(--panel-text-muted)">
              Kuota pencarian tempat hari ini hampir habis. Untuk sementara, hasil hanya dari tempat yang pernah dipakai Meja.
            </p>
          )}
          {canSearch && searchState === "success" && suggestions.length === 0 && (
            <p id="place-search-status" role="status" className="text-sm text-(--panel-text-muted)">
              {picker.dariCache
                ? "Tempat ini belum pernah dipakai Meja. Coba nama tempat lain, atau cari lagi besok."
                : "Tempat belum ditemukan. Coba kata kunci lain."}
            </p>
          )}

          {canSearch && suggestions.length > 0 && (
            <ul aria-label="Hasil pencarian tempat" className="max-h-72 overflow-y-auto rounded-lg border border-(--divider) bg-(--field)">
              {suggestions.map((suggestion) => (
                <li key={suggestion.placeId} className="border-b border-(--divider) last:border-b-0">
                  <button
                    type="button"
                    className="min-h-14 w-full px-3 py-2 text-left hover:bg-(--panel-alt) focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-(--accent) disabled:cursor-wait disabled:opacity-60"
                    onClick={() => void picker.choosePlace(suggestion)}
                    disabled={resolving}
                  >
                    <span className="block truncate text-sm font-medium text-(--panel-text)">{suggestion.judul}</span>
                    <span className="mt-0.5 block line-clamp-2 text-xs text-(--panel-text-muted)">{suggestion.subjudul}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {resolving && <p role="status" className="text-sm text-(--panel-text-muted)">Memuat detail tempat…</p>}
        </>
      )}
    </div>
  );
}

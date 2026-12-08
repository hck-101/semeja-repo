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
      <label htmlFor="place-search" className="block text-sm font-medium text-neutral-900">
        Lokasi Meja
      </label>

      {value ? (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-neutral-300 bg-white p-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-neutral-950">{value.nama}</p>
            <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{value.alamat}</p>
          </div>
          <button
            type="button"
            className="min-h-11 shrink-0 rounded-md border border-neutral-300 px-3 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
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
            className="min-h-11 w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-950 outline-none placeholder:text-neutral-500 focus:border-neutral-700 focus:ring-2 focus:ring-neutral-300"
          />
          <p id="place-search-help" className="text-xs text-neutral-600">
            Cari tempat di Indonesia. Hasil peta dan alamat dari Geoapify dan OpenStreetMap.
          </p>

          {canSearch && message && (
            <div id="place-search-status" role="alert" className="space-y-2 text-sm text-red-700">
              <p>{message}</p>
              {picker.canRetry && (
                <button
                  type="button"
                  className="min-h-11 rounded-md border border-neutral-300 px-3 font-medium text-neutral-800 hover:bg-neutral-50"
                  onClick={picker.retry}
                  disabled={resolving}
                >
                  Coba lagi
                </button>
              )}
            </div>
          )}
          {canSearch && searchState === "loading" && <p id="place-search-status" role="status" className="text-sm text-neutral-600">Mencari tempat…</p>}
          {canSearch && picker.dariCache && (
            <p role="status" className="text-sm text-neutral-700">
              Kuota pencarian tempat hari ini hampir habis. Untuk sementara, hasil hanya dari tempat yang pernah dipakai Meja.
            </p>
          )}
          {canSearch && searchState === "success" && suggestions.length === 0 && (
            <p id="place-search-status" role="status" className="text-sm text-neutral-600">
              {picker.dariCache
                ? "Tempat ini belum pernah dipakai Meja. Coba nama tempat lain, atau cari lagi besok."
                : "Tempat belum ditemukan. Coba kata kunci lain."}
            </p>
          )}

          {canSearch && suggestions.length > 0 && (
            <ul aria-label="Hasil pencarian tempat" className="max-h-72 overflow-y-auto rounded-lg border border-neutral-200 bg-white">
              {suggestions.map((suggestion) => (
                <li key={suggestion.placeId} className="border-b border-neutral-100 last:border-b-0">
                  <button
                    type="button"
                    className="min-h-14 w-full px-3 py-2 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-neutral-700 disabled:cursor-wait disabled:opacity-60"
                    onClick={() => void picker.choosePlace(suggestion)}
                    disabled={resolving}
                  >
                    <span className="block truncate text-sm font-medium text-neutral-950">{suggestion.judul}</span>
                    <span className="mt-0.5 block line-clamp-2 text-xs text-neutral-600">{suggestion.subjudul}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {resolving && <p role="status" className="text-sm text-neutral-600">Memuat detail tempat…</p>}
        </>
      )}
    </div>
  );
}

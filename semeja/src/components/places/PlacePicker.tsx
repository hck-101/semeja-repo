"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/contracts/common";
import { SaranTempat, Tempat } from "@/contracts/tempat";

type Place = typeof Tempat._output;
type Suggestion = typeof SaranTempat._output;

type Props = {
  grupVisibilitas: "publik" | "privat";
  value: Place | null;
  onChange: (tempat: Place | null) => void;
  accessToken: string;
};

type SearchState = "idle" | "loading" | "error" | "success";

async function responseMessage(response: Response, fallback: string): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = ApiError.safeParse(payload);
  return parsed.success ? parsed.data.error.message : fallback;
}

export function PlacePicker({ grupVisibilitas, value, onChange, accessToken }: Props) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [retrySuggestion, setRetrySuggestion] = useState<Suggestion | null>(null);
  const canSearch = query.trim().length >= 2 && !value;

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < 2 || value) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchState("loading");
      setMessage(null);
      const params = new URLSearchParams({ q: normalizedQuery });

      try {
        const response = await fetch(`/api/places/autocomplete?${params}`, {
          headers: { authorization: `Bearer ${accessToken}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          setMessage(await responseMessage(response, "Pencarian tempat gagal. Coba lagi."));
          setSearchState("error");
          setSuggestions([]);
          return;
        }

        const payload: unknown = await response.json();
        const suggestionsPayload = SaranTempat.array().safeParse(
          typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null,
        );
        if (!suggestionsPayload.success) {
          setMessage("Hasil pencarian tempat tidak dapat dibaca.");
          setSearchState("error");
          setSuggestions([]);
          return;
        }

        setSuggestions(suggestionsPayload.data);
        setSearchState("success");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage("Koneksi terputus. Periksa jaringan lalu coba lagi.");
        setSearchState("error");
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, query, searchAttempt, value]);

  async function choosePlace(suggestion: Suggestion) {
    setResolving(true);
    setMessage(null);
    setRetrySuggestion(null);

    try {
      const response = await fetch("/api/places/resolve", {
        method: "POST",
        headers: {
          authorization: `Bearer ${accessToken}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ placeId: suggestion.placeId }),
      });
      if (!response.ok) {
        setMessage(await responseMessage(response, "Detail tempat gagal dimuat. Coba lagi."));
        setRetrySuggestion(suggestion);
        return;
      }

      const payload: unknown = await response.json();
      const placePayload = Tempat.safeParse(
        typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null,
      );
      if (!placePayload.success) {
        setMessage("Data tempat yang diterima tidak valid.");
        setRetrySuggestion(suggestion);
        return;
      }
      if (grupVisibilitas === "publik" && !placePayload.data.isPublik) {
        setMessage("Grup publik hanya bisa memakai tempat umum.");
        return;
      }

      onChange(placePayload.data);
      setQuery("");
      setSuggestions([]);
    } catch {
      setMessage("Koneksi terputus. Pilihan tempat belum tersimpan.");
      setRetrySuggestion(suggestion);
    } finally {
      setResolving(false);
    }
  }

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
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSuggestions([]);
              setMessage(null);
              setSearchState("idle");
              setRetrySuggestion(null);
            }}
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
              {(searchState === "error" || retrySuggestion) && (
                <button
                  type="button"
                  className="min-h-11 rounded-md border border-neutral-300 px-3 font-medium text-neutral-800 hover:bg-neutral-50"
                  onClick={() => {
                    if (retrySuggestion) {
                      void choosePlace(retrySuggestion);
                      return;
                    }
                    setSearchAttempt((attempt) => attempt + 1);
                  }}
                  disabled={resolving}
                >
                  Coba lagi
                </button>
              )}
            </div>
          )}
          {canSearch && searchState === "loading" && <p id="place-search-status" role="status" className="text-sm text-neutral-600">Mencari tempat…</p>}
          {canSearch && searchState === "success" && suggestions.length === 0 && (
            <p id="place-search-status" role="status" className="text-sm text-neutral-600">Tempat belum ditemukan. Coba kata kunci lain.</p>
          )}

          {canSearch && suggestions.length > 0 && (
            <ul aria-label="Hasil pencarian tempat" className="max-h-72 overflow-y-auto rounded-lg border border-neutral-200 bg-white">
              {suggestions.map((suggestion) => (
                <li key={suggestion.placeId} className="border-b border-neutral-100 last:border-b-0">
                  <button
                    type="button"
                    className="min-h-14 w-full px-3 py-2 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-neutral-700 disabled:cursor-wait disabled:opacity-60"
                    onClick={() => void choosePlace(suggestion)}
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

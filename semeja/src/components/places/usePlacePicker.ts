"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/contracts/common";
import { AutocompleteRespons, type SaranTempat, Tempat } from "@/contracts/tempat";

type SearchState = "idle" | "loading" | "error" | "success";

const JEDA_KETIK_MS = 350;
const PANJANG_MIN_PENCARIAN = 2;

type Hasil<T> = { ok: true; data: T } | { ok: false; message: string };

function dataDari(payload: unknown): unknown {
  return typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null;
}

async function pesanError(response: Response, fallback: string): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = ApiError.safeParse(payload);
  return parsed.success ? parsed.data.error.message : fallback;
}

async function cariSaran(accessToken: string, q: string, umum: boolean, signal: AbortSignal): Promise<Hasil<AutocompleteRespons>> {
  const params = new URLSearchParams({ q });
  if (umum) params.set("umum", "1");
  const response = await fetch(`/api/places/autocomplete?${params}`, {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal,
  });
  if (!response.ok) return { ok: false, message: await pesanError(response, "Pencarian tempat gagal. Coba lagi.") };

  const parsed = AutocompleteRespons.safeParse(dataDari(await response.json()));
  if (!parsed.success) return { ok: false, message: "Hasil pencarian tempat tidak dapat dibaca." };
  return { ok: true, data: parsed.data };
}

async function ambilDetailTempat(accessToken: string, placeId: string): Promise<Hasil<Tempat>> {
  const response = await fetch("/api/places/resolve", {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
    body: JSON.stringify({ placeId }),
  });
  if (!response.ok) return { ok: false, message: await pesanError(response, "Detail tempat gagal dimuat. Coba lagi.") };

  const parsed = Tempat.safeParse(dataDari(await response.json()));
  if (!parsed.success) return { ok: false, message: "Data tempat yang diterima tidak valid." };
  return { ok: true, data: parsed.data };
}

export function usePlacePicker({
  accessToken,
  grupVisibilitas,
  hasValue,
  onChange,
}: {
  accessToken: string;
  grupVisibilitas: "publik" | "privat";
  hasValue: boolean;
  onChange: (tempat: Tempat | null) => void;
}) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SaranTempat[]>([]);
  const [dariCache, setDariCache] = useState(false);
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [searchAttempt, setSearchAttempt] = useState(0);
  const [retrySuggestion, setRetrySuggestion] = useState<SaranTempat | null>(null);
  const canSearch = query.trim().length >= PANJANG_MIN_PENCARIAN && !hasValue;
  const umum = grupVisibilitas === "publik";

  useEffect(() => {
    const normalizedQuery = query.trim();
    if (normalizedQuery.length < PANJANG_MIN_PENCARIAN || hasValue) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchState("loading");
      setMessage(null);
      try {
        const result = await cariSaran(accessToken, normalizedQuery, umum, controller.signal);
        if (controller.signal.aborted) return;
        if (!result.ok) {
          setMessage(result.message);
          setSearchState("error");
          setSuggestions([]);
          return;
        }
        setSuggestions(result.data.saran);
        setDariCache(result.data.sumber === "cache");
        setSearchState("success");
      } catch (error) {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) return;
        setMessage("Koneksi terputus. Periksa jaringan lalu coba lagi.");
        setSearchState("error");
      }
    }, JEDA_KETIK_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, query, searchAttempt, hasValue, umum]);

  function changeQuery(value: string) {
    setQuery(value);
    setSuggestions([]);
    setMessage(null);
    setSearchState("idle");
    setRetrySuggestion(null);
  }

  async function choosePlace(suggestion: SaranTempat) {
    setResolving(true);
    setMessage(null);
    setRetrySuggestion(null);

    try {
      const result = await ambilDetailTempat(accessToken, suggestion.placeId);
      if (!result.ok) {
        setMessage(result.message);
        setRetrySuggestion(suggestion);
        return;
      }
      if (umum && !result.data.isPublik) {
        setMessage("Lokasi ini tidak terdaftar sebagai tempat umum untuk Meja publik. Pilih tempat lain, seperti kafe atau perpustakaan.");
        return;
      }
      onChange(result.data);
      setQuery("");
      setSuggestions([]);
    } catch {
      setMessage("Koneksi terputus. Pilihan tempat belum tersimpan.");
      setRetrySuggestion(suggestion);
    } finally {
      setResolving(false);
    }
  }

  function retry() {
    if (retrySuggestion) {
      void choosePlace(retrySuggestion);
      return;
    }
    setSearchAttempt((attempt) => attempt + 1);
  }

  return {
    query,
    suggestions,
    searchState,
    /** true jika kuota Geoapify hari ini hampir habis dan saran hanya berasal dari tempat tersimpan. */
    dariCache: searchState === "success" && dariCache,
    message,
    resolving,
    canSearch,
    canRetry: searchState === "error" || retrySuggestion !== null,
    changeQuery,
    choosePlace,
    retry,
  };
}

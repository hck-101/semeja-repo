"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { ApiError, type LatLng } from "@/contracts/common";
import { DaftarRespons } from "@/contracts/discover";
import type { RentangWaktu } from "@/contracts/enums";

type Waktu = z.infer<typeof RentangWaktu>;
type FetchState = "idle" | "loading" | "success" | "error";
type Origin = LatLng | null;
type QueryResult = { key: string; state: Exclude<FetchState, "idle">; data: DaftarRespons | null; message: string | null };
type MoreState = { key: string; state: "idle" | "loading" | "error"; message: string | null };

async function fetchPage(
  accessToken: string,
  query: URLSearchParams,
  signal?: AbortSignal,
): Promise<DaftarRespons> {
  const timeoutSignal = AbortSignal.timeout(15_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;
  let response: Response;
  try {
    response = await fetch(`/api/discover/list?${query}`, {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: requestSignal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeoutSignal.aborted) throw new Error("Koneksi terlalu lama. Coba muat daftar lagi.");
    throw new Error("Daftar Meja gagal dimuat. Periksa koneksi lalu coba lagi.");
  }
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch (error) {
    if (signal?.aborted) throw error;
    if (timeoutSignal.aborted) throw new Error("Koneksi terlalu lama. Coba muat daftar lagi.");
  }
  if (!response.ok) {
    const parsedError = ApiError.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error.message : "Daftar Meja gagal dimuat.");
  }
  const parsed = DaftarRespons.safeParse(payload);
  if (!parsed.success) throw new Error("Data daftar Meja tidak dapat dibaca. Muat ulang halaman.");
  return parsed.data;
}

function makeQuery({
  area,
  origin,
  waktu,
  minat,
  cursor,
}: {
  area: string;
  origin: Origin;
  waktu: Waktu;
  minat: string[];
  cursor?: string;
}): URLSearchParams {
  const query = new URLSearchParams({ waktu });
  if (area.trim()) query.set("area", area.trim());
  if (origin) {
    query.set("lat", String(origin.lat));
    query.set("lng", String(origin.lng));
  }
  if (minat.length > 0) query.set("minat", minat.join(","));
  if (cursor) query.set("cursor", cursor);
  return query;
}

/**
 * Cursor berbasis offset, jadi Meja yang baru dibuat atau berubah status di antara dua permintaan bisa bergeser
 * dan muncul lagi di halaman berikutnya. Meja yang sudah tampil dibuang supaya kartu tidak dobel.
 */
function mergePages(current: DaftarRespons, nextPage: DaftarRespons): DaftarRespons {
  const shownMeja = new Set(current.data.flatMap((group) => group.meja.map((meja) => meja.id)));
  const groups = new Map(current.data.map((group) => [group.grup.id, group]));

  for (const group of nextPage.data) {
    const newMeja = group.meja.filter((meja) => !shownMeja.has(meja.id));
    if (newMeja.length === 0) continue;
    newMeja.forEach((meja) => shownMeja.add(meja.id));

    const existing = groups.get(group.grup.id);
    groups.set(group.grup.id, existing ? { ...existing, meja: [...existing.meja, ...newMeja] } : { ...group, meja: newMeja });
  }
  return { data: [...groups.values()], nextCursor: nextPage.nextCursor };
}

export function useDiscoverList({
  accessToken,
  area,
  origin,
  waktu,
  minat,
  enabled,
}: {
  accessToken: string;
  area: string;
  origin: Origin;
  waktu: Waktu;
  minat: string[];
  enabled: boolean;
}) {
  const [result, setResult] = useState<QueryResult | null>(null);
  const [moreState, setMoreState] = useState<MoreState>({ key: "", state: "idle", message: null });
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const hasQuery = Boolean(area.trim() || origin);
  const key = JSON.stringify({ accessToken, area: area.trim(), origin, waktu, minat, attempt });
  const canFetch = enabled && hasQuery;
  const currentResult = result?.key === key ? result : null;
  const data = currentResult?.data ?? null;
  const fetchState: FetchState = !canFetch ? "idle" : currentResult?.state ?? "loading";
  const message = currentResult?.message ?? null;
  const currentMoreState = moreState.key === key ? moreState : null;

  useEffect(() => {
    generation.current += 1;
    const currentGeneration = generation.current;
    if (!canFetch) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setMoreState({ key, state: "idle", message: null });
      setResult({ key, state: "loading", data: null, message: null });
      try {
        const page = await fetchPage(accessToken, makeQuery({ area, origin, waktu, minat }), controller.signal);
        if (generation.current !== currentGeneration) return;
        setResult({ key, state: "success", data: page, message: null });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (generation.current !== currentGeneration) return;
        setResult({
          key,
          state: "error",
          data: null,
          message: error instanceof Error ? error.message : "Daftar Meja gagal dimuat. Periksa koneksi.",
        });
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, area, attempt, canFetch, key, minat, origin, waktu]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  const loadMore = useCallback(async () => {
    if (!data?.nextCursor || currentMoreState?.state === "loading") return;
    const currentGeneration = generation.current;
    setMoreState({ key, state: "loading", message: null });
    try {
      const nextPage = await fetchPage(
        accessToken,
        makeQuery({ area, origin, waktu, minat, cursor: data.nextCursor }),
      );
      if (generation.current !== currentGeneration) return;
      setResult((current) => current?.key === key && current.data
        ? { ...current, data: mergePages(current.data, nextPage) }
        : current);
      setMoreState({ key, state: "idle", message: null });
    } catch (error) {
      if (generation.current !== currentGeneration) return;
      setMoreState({
        key,
        state: "error",
        message: error instanceof Error ? error.message : "Meja berikutnya gagal dimuat.",
      });
    }
  }, [accessToken, area, currentMoreState?.state, data, key, minat, origin, waktu]);

  return {
    data,
    fetchState,
    message,
    moreMessage: currentMoreState?.message ?? null,
    isLoadingMore: currentMoreState?.state === "loading",
    retry,
    loadMore,
  };
}

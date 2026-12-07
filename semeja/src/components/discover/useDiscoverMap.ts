"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@/contracts/common";
import { DiscoverMapResponse } from "@/contracts/discover";

type Bounds = { swLat: number; swLng: number; neLat: number; neLng: number };
type WaktuFilter = "sekarang" | "hari_ini" | "minggu_ini";
type FetchState = "loading" | "success" | "error";

async function readError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = ApiError.safeParse(payload);
  return parsed.success ? parsed.data.error.message : "Peta gagal dimuat. Periksa koneksi lalu coba lagi.";
}

export function useDiscoverMap({
  accessToken,
  bounds,
  waktu,
  minat,
  enabled,
}: {
  accessToken: string;
  bounds: Bounds;
  waktu: WaktuFilter;
  minat: string[];
  enabled: boolean;
}) {
  const [data, setData] = useState<DiscoverMapResponse | null>(null);
  const [fetchState, setFetchState] = useState<FetchState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setFetchState("loading");
      setMessage(null);
      const query = new URLSearchParams({
        swLat: String(bounds.swLat),
        swLng: String(bounds.swLng),
        neLat: String(bounds.neLat),
        neLng: String(bounds.neLng),
        waktu,
      });
      if (minat.length > 0) query.set("minat", minat.join(","));

      try {
        const response = await fetch(`/api/discover/map?${query}`, {
          headers: { authorization: `Bearer ${accessToken}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          setMessage(await readError(response));
          setFetchState("error");
          return;
        }

        const payload: unknown = await response.json();
        const parsed = DiscoverMapResponse.safeParse(
          typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null,
        );
        if (!parsed.success) {
          setMessage("Data peta tidak dapat dibaca. Coba muat ulang.");
          setFetchState("error");
          return;
        }
        setData(parsed.data);
        setFetchState("success");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage("Koneksi terputus. Periksa jaringan lalu coba lagi.");
        setFetchState("error");
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, attempt, bounds, enabled, minat, waktu]);

  function retry() {
    setFetchState("loading");
    setAttempt((value) => value + 1);
  }

  return {
    data,
    fetchState,
    message,
    retry,
  };
}

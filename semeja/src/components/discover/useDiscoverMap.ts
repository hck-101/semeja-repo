"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import { ApiError } from "@/contracts/common";
import { PetaRespons } from "@/contracts/discover";
import type { RentangWaktu } from "@/contracts/enums";

export type BatasPeta = { swLat: number; swLng: number; neLat: number; neLng: number };
type FetchState = "loading" | "success" | "error";

// Peta memicu moveend berkali-kali saat digeser; tunggu sebentar supaya hanya posisi akhir yang dimuat.
const JEDA_GESER_MS = 400;
const BATAS_WAKTU_MS = 15_000;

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
}: {
  accessToken: string;
  bounds: BatasPeta;
  waktu: z.infer<typeof RentangWaktu>;
  minat: string[];
}) {
  const [data, setData] = useState<PetaRespons | null>(null);
  const [fetchState, setFetchState] = useState<FetchState>("loading");
  const [message, setMessage] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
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
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(BATAS_WAKTU_MS)]),
        });
        if (!response.ok) {
          setMessage(await readError(response));
          setFetchState("error");
          return;
        }

        const payload: unknown = await response.json();
        const parsed = PetaRespons.safeParse(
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
        if (controller.signal.aborted) return;
        const isTimeout = error instanceof DOMException && error.name === "TimeoutError";
        setMessage(isTimeout
          ? "Peta terlalu lama dimuat. Coba lagi."
          : "Koneksi terputus. Periksa jaringan lalu coba lagi.");
        setFetchState("error");
      }
    }, JEDA_GESER_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, attempt, bounds, minat, waktu]);

  function retry() {
    setAttempt((value) => value + 1);
  }

  return { data, fetchState, message, retry };
}

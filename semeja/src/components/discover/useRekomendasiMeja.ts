"use client";

import { useEffect, useState } from "react";
import type { LatLng } from "@/contracts/common";
import { RekomendasiRespons, type RentangWaktu } from "@/contracts";
import { AkunApiError, requestAkun } from "@/lib/akun-client";

type FilterRekomendasi = {
  waktu: RentangWaktu;
  area: string | null;
  lokasi: LatLng | null;
};

/** Hasil dicatat bersama kunci permintaannya; hasil untuk filter lama dianggap belum ada. */
type Hasil = { kunci: string } & ({ status: "success"; data: RekomendasiRespons } | { status: "error"; pesan: string });

export type StatusRekomendasi =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; pesan: string }
  | { status: "success"; data: RekomendasiRespons };

function paramsDari(filter: FilterRekomendasi): string | null {
  if (!filter.area && !filter.lokasi) return null;
  const params = new URLSearchParams({ waktu: filter.waktu });
  if (filter.area) params.set("area", filter.area);
  if (filter.lokasi) {
    params.set("lat", String(filter.lokasi.lat));
    params.set("lng", String(filter.lokasi.lng));
  }
  return params.toString();
}

/** Bagian "Sesuai minatmu": mengikuti area, lokasi, dan waktu Daftar; minat diambil server dari profil. */
export function useRekomendasiMeja(accessToken: string, filter: FilterRekomendasi) {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [ulangan, setUlangan] = useState(0);
  const params = paramsDari(filter);
  const kunci = params === null ? null : `${params}#${ulangan}`;

  useEffect(() => {
    if (params === null || kunci === null) return;
    const controller = new AbortController();

    requestAkun(`/api/discover/recommendations?${params}`, RekomendasiRespons, { token: accessToken, signal: controller.signal })
      .then((data) => setHasil({ kunci, status: "success", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const pesan = error instanceof AkunApiError && error.code === "UNAUTHENTICATED"
          ? "Sesi Anda telah berakhir. Silakan masuk kembali untuk melihat rekomendasi."
          : "Rekomendasi belum termuat. Periksa koneksi, lalu coba lagi.";
        setHasil({ kunci, status: "error", pesan });
      });

    return () => controller.abort();
  }, [accessToken, kunci, params]);

  let keadaan: StatusRekomendasi = { status: "loading" };
  if (kunci === null) keadaan = { status: "idle" };
  else if (hasil && hasil.kunci === kunci) keadaan = hasil;

  return { keadaan, muatUlang: () => setUlangan((nilai) => nilai + 1) };
}

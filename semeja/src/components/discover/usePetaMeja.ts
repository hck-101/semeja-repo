"use client";

import { useEffect, useMemo, useState } from "react";
import { PetaRespons, type RentangWaktu } from "@/contracts";
import { AkunApiError, requestAkun } from "@/lib/akun-client";

export type BatasPeta = { swLat: number; swLng: number; neLat: number; neLng: number };
export type StatusMuat = "idle" | "loading" | "success" | "error";

/** Peta mengirim batas baru setiap kali digeser; tunggu gerakannya berhenti dulu supaya tidak memanggil API tiap frame. */
const JEDA_GESER_MS = 400;

function pesanGagal(error: unknown): string {
  if (error instanceof AkunApiError && error.code === "UNAUTHENTICATED") {
    return "Sesi Anda telah berakhir. Silakan masuk kembali untuk melihat peta.";
  }
  if (error instanceof AkunApiError) return error.message;
  return "Meja di area ini gagal dimuat. Periksa koneksi, lalu coba lagi.";
}

/**
 * Data peta penemuan mengikuti batas layar serta filter kecamatan, waktu, dan minat.
 * Permintaan lama dibatalkan saat peta digeser lagi, jadi hasil basi tidak menimpa hasil baru.
 */
export function usePetaMeja(accessToken: string, waktu: RentangWaktu, minatTeks: string, area: string | null) {
  const [batas, setBatas] = useState<BatasPeta | null>(null);
  const [data, setData] = useState<PetaRespons | null>(null);
  const [status, setStatus] = useState<StatusMuat>("idle");
  const [pesan, setPesan] = useState<string | null>(null);
  const [ulangan, setUlangan] = useState(0);

  useEffect(() => {
    if (!batas) return;

    const controller = new AbortController();
    const penunda = window.setTimeout(() => {
      setStatus("loading");
      setPesan(null);

      const params = new URLSearchParams({
        swLat: String(batas.swLat),
        swLng: String(batas.swLng),
        neLat: String(batas.neLat),
        neLng: String(batas.neLng),
        waktu,
      });
      if (minatTeks) params.set("minatTeks", minatTeks);
      if (area) params.set("area", area);

      requestAkun(`/api/discover/map?${params.toString()}`, PetaRespons, { token: accessToken, signal: controller.signal })
        .then((hasil) => {
          if (controller.signal.aborted) return;
          setData(hasil);
          setStatus("success");
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setStatus("error");
          setPesan(pesanGagal(error));
        });
    }, JEDA_GESER_MS);

    return () => {
      window.clearTimeout(penunda);
      controller.abort();
    };
  }, [accessToken, area, batas, minatTeks, ulangan, waktu]);

  const totalMeja = useMemo(() => {
    if (!data) return 0;
    const diTitik = data.titik.reduce((jumlah, titik) => jumlah + titik.meja.length, 0);
    return data.area.reduce((jumlah, area) => jumlah + area.jumlahMeja, diTitik);
  }, [data]);

  return {
    data,
    status,
    pesan,
    totalMeja,
    setBatas,
    muatUlang: () => setUlangan((nilai) => nilai + 1),
  };
}

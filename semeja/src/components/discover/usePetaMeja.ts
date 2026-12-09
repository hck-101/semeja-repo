"use client";

import { useEffect, useMemo, useState } from "react";
import { PetaRespons, type RentangWaktu } from "@/contracts";
import { AkunApiError, requestAkun } from "@/lib/akun-client";

export type BatasPeta = { swLat: number; swLng: number; neLat: number; neLng: number };
export type StatusMuat = "idle" | "loading" | "success" | "error";
type PencarianPeta = { minatTeks: string; area: string | null; versi: number };
type HasilPeta = { permintaan: string; filter: string; data: PetaRespons | null; pesan: string | null };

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
 * Jelajah mengikuti batas layar. Pencarian memakai kecamatan dan kata kunci yang sudah dikirim.
 */
export function usePetaMeja(accessToken: string, waktu: RentangWaktu, { minatTeks, area, versi }: PencarianPeta) {
  const [batas, setBatas] = useState<BatasPeta | null>(null);
  const [hasil, setHasil] = useState<HasilPeta | null>(null);
  const [ulangan, setUlangan] = useState(0);
  const sedangMencari = Boolean(minatTeks || area);

  const params = new URLSearchParams({ waktu });
  if (minatTeks) params.set("minatTeks", minatTeks);
  if (area) params.set("area", area);
  const filter = `${params.toString()}#${versi}`;
  if (!sedangMencari && batas) {
    for (const [kunci, nilai] of Object.entries(batas)) params.set(kunci, String(nilai));
  }
  const query = sedangMencari || batas ? params.toString() : null;
  const permintaan = query === null ? null : `${query}#${versi}:${ulangan}`;
  const data = hasil?.filter === filter ? hasil.data : null;
  const hasilTerbaru = hasil?.permintaan === permintaan ? hasil : null;
  const pesan = hasilTerbaru?.pesan ?? null;
  const status: StatusMuat = permintaan === null ? "idle" : !hasilTerbaru ? "loading" : pesan ? "error" : "success";

  useEffect(() => {
    if (query === null || permintaan === null) return;

    const controller = new AbortController();
    const penunda = window.setTimeout(() => {
      requestAkun(`/api/discover/map?${query}`, PetaRespons, { token: accessToken, signal: controller.signal })
        .then((data) => {
          if (controller.signal.aborted) return;
          setHasil({ permintaan, filter, data, pesan: null });
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setHasil((sebelumnya) => ({
            permintaan, filter, pesan: pesanGagal(error), data: sebelumnya?.filter === filter ? sebelumnya.data : null,
          }));
        });
    }, sedangMencari ? 0 : JEDA_GESER_MS);

    return () => {
      window.clearTimeout(penunda);
      controller.abort();
    };
  }, [accessToken, filter, permintaan, query, sedangMencari]);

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

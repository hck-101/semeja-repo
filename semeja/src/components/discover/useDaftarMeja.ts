"use client";

import { useEffect, useRef, useState } from "react";
import type { LatLng } from "@/contracts/common";
import { DaftarRespons, type RentangWaktu } from "@/contracts";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import type { StatusMuat } from "./usePetaMeja";

type FilterDaftar = {
  waktu: RentangWaktu;
  minat: string[];
  area: string | null;
  lokasi: LatLng | null;
};

/** Hasil selalu dicatat bersama kunci permintaannya; hasil untuk kunci lama dianggap belum ada. */
type Hasil = { kunci: string } & ({ status: "success"; data: DaftarRespons } | { status: "error"; pesan: string });
type MuatLagi = { state: "idle" | "loading" } | { state: "error"; message: string };

function pesanGagal(error: unknown, cadangan: string): string {
  if (error instanceof AkunApiError && error.code === "UNAUTHENTICATED") {
    return "Sesi login berakhir. Masuk lagi untuk melihat daftar Meja.";
  }
  if (error instanceof AkunApiError) return error.message;
  return cadangan;
}

/** Query halaman pertama, atau null jika belum ada kecamatan maupun lokasi (API butuh salah satunya). */
function paramsAwal(filter: FilterDaftar): string | null {
  if (!filter.area && !filter.lokasi) return null;
  const params = new URLSearchParams({ waktu: filter.waktu });
  if (filter.area) params.set("area", filter.area);
  if (filter.lokasi) {
    params.set("lat", String(filter.lokasi.lat));
    params.set("lng", String(filter.lokasi.lng));
  }
  if (filter.minat.length > 0) params.set("minat", filter.minat.join(","));
  return params.toString();
}

/** Daftar Meja per Grup dengan halaman bercursor, mengikuti filter dari useFilterPenemuan. */
export function useDaftarMeja(accessToken: string, filter: FilterDaftar) {
  const [hasil, setHasil] = useState<Hasil | null>(null);
  const [lanjutan, setLanjutan] = useState<{ kunci: string; muat: MuatLagi } | null>(null);
  const [ulangan, setUlangan] = useState(0);
  // Dibatalkan saat filter berubah, supaya halaman lanjutan dari filter lama tidak ikut tergabung.
  const controllerRef = useRef<AbortController | null>(null);

  const params = paramsAwal(filter);
  const kunci = params === null ? null : `${params}#${ulangan}`;

  useEffect(() => {
    if (params === null || kunci === null) return;

    const controller = new AbortController();
    controllerRef.current = controller;

    requestAkun(`/api/discover/list?${params}`, DaftarRespons, { token: accessToken, signal: controller.signal })
      .then((data) => setHasil({ kunci, status: "success", data }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setHasil({ kunci, status: "error", pesan: pesanGagal(error, "Daftar Meja gagal dimuat. Periksa koneksi, lalu coba lagi.") });
      });

    return () => controller.abort();
  }, [accessToken, kunci, params]);

  const hasilIni = hasil && hasil.kunci === kunci ? hasil : null;
  const data = hasilIni?.status === "success" ? hasilIni.data : null;
  const muatLagi: MuatLagi = lanjutan && lanjutan.kunci === kunci ? lanjutan.muat : { state: "idle" };

  let status: StatusMuat = "loading";
  if (kunci === null) status = "idle";
  else if (hasilIni) status = hasilIni.status;

  async function muatBerikutnya() {
    const controller = controllerRef.current;
    if (!controller || !kunci || !data?.nextCursor || muatLagi.state === "loading") return;

    setLanjutan({ kunci, muat: { state: "loading" } });
    try {
      const halaman = await requestAkun(
        `/api/discover/list?${params}&cursor=${encodeURIComponent(data.nextCursor)}`,
        DaftarRespons,
        { token: accessToken, signal: controller.signal },
      );
      setHasil((sekarang) => {
        if (!sekarang || sekarang.kunci !== kunci || sekarang.status !== "success") return sekarang;
        return { ...sekarang, data: { data: [...sekarang.data.data, ...halaman.data], nextCursor: halaman.nextCursor } };
      });
      setLanjutan({ kunci, muat: { state: "idle" } });
    } catch (error) {
      if (controller.signal.aborted) return;
      setLanjutan({ kunci, muat: { state: "error", message: pesanGagal(error, "Meja lainnya gagal dimuat. Coba lagi.") } });
    }
  }

  const totalMeja = data ? data.data.reduce((jumlah, kelompok) => jumlah + kelompok.meja.length, 0) : 0;

  return {
    data,
    status,
    pesan: hasilIni?.status === "error" ? hasilIni.pesan : null,
    muatLagi,
    totalMeja,
    adaPencarian: kunci !== null,
    muatBerikutnya,
    muatUlang: () => setUlangan((nilai) => nilai + 1),
  };
}

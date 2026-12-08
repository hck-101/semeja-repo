"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { LatLng } from "@/contracts/common";
import { PetaRespons, type RentangWaktu } from "@/contracts";
import { AkunApiError, requestAkun } from "@/lib/akun-client";

export type BatasPeta = { swLat: number; swLng: number; neLat: number; neLng: number };
export type StatusMuat = "idle" | "loading" | "success" | "error";

/** Peta mengirim batas baru setiap kali digeser; tunggu gerakannya berhenti dulu supaya tidak memanggil API tiap frame. */
const JEDA_GESER_MS = 400;
const BATAS_WAKTU_LOKASI_MS = 10_000;

function pesanGagal(error: unknown): string {
  if (error instanceof AkunApiError && error.code === "UNAUTHENTICATED") {
    return "Sesi login berakhir. Masuk lagi untuk melihat peta.";
  }
  if (error instanceof AkunApiError) return error.message;
  return "Meja di area ini gagal dimuat. Periksa koneksi, lalu coba lagi.";
}

/**
 * Data peta penemuan: mengikuti batas layar, filter waktu, dan filter minat.
 * Permintaan lama dibatalkan saat peta digeser lagi, jadi hasil basi tidak menimpa hasil baru.
 */
export function usePetaMeja(accessToken: string) {
  const [batas, setBatas] = useState<BatasPeta | null>(null);
  const [waktu, setWaktu] = useState<RentangWaktu>("hari_ini");
  const [minat, setMinat] = useState<string[]>([]);
  const [data, setData] = useState<PetaRespons | null>(null);
  const [status, setStatus] = useState<StatusMuat>("idle");
  const [pesan, setPesan] = useState<string | null>(null);
  const [ulangan, setUlangan] = useState(0);
  const [lokasiSaya, setLokasiSaya] = useState<LatLng | null>(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);
  const [pesanLokasi, setPesanLokasi] = useState<string | null>(null);

  const kunciMinat = minat.join(",");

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
      if (kunciMinat) params.set("minat", kunciMinat);

      requestAkun(`/api/discover/map?${params.toString()}`, PetaRespons, { token: accessToken, signal: controller.signal })
        .then((hasil) => {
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
  }, [accessToken, batas, kunciMinat, ulangan, waktu]);

  const cariLokasiSaya = useCallback(() => {
    if (!navigator.geolocation) {
      setPesanLokasi("Peramban ini tidak bisa membagikan lokasi. Geser peta ke areamu.");
      return;
    }
    setMencariLokasi(true);
    setPesanLokasi(null);
    navigator.geolocation.getCurrentPosition(
      (posisi) => {
        setLokasiSaya({ lat: posisi.coords.latitude, lng: posisi.coords.longitude });
        setMencariLokasi(false);
      },
      (error) => {
        setMencariLokasi(false);
        setPesanLokasi(
          error.code === error.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Aktifkan izin lokasi di peramban, atau geser peta ke areamu."
            : "Lokasimu belum ditemukan. Coba lagi, atau geser peta ke areamu.",
        );
      },
      { timeout: BATAS_WAKTU_LOKASI_MS },
    );
  }, []);

  const ubahMinat = useCallback((id: string) => {
    setMinat((sekarang) => (sekarang.includes(id) ? sekarang.filter((x) => x !== id) : [...sekarang, id]));
  }, []);

  const totalMeja = useMemo(() => {
    if (!data) return 0;
    const diTitik = data.titik.reduce((jumlah, titik) => jumlah + titik.meja.length, 0);
    return data.area.reduce((jumlah, area) => jumlah + area.jumlahMeja, diTitik);
  }, [data]);

  return {
    data,
    status,
    pesan,
    pesanLokasi,
    totalMeja,
    waktu,
    minat,
    lokasiSaya,
    mencariLokasi,
    setBatas,
    setWaktu,
    ubahMinat,
    cariLokasiSaya,
    muatUlang: () => setUlangan((nilai) => nilai + 1),
  };
}

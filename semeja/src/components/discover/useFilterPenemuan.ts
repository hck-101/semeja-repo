"use client";

import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "@/contracts/common";
import type { RentangWaktu } from "@/contracts/enums";

const BATAS_WAKTU_LOKASI_MS = 10_000;
const JEDA_KETIK_MS = 300;

/**
 * Filter yang dipakai bersama oleh Peta dan Daftar. Disimpan di atas kedua tampilan supaya
 * pilihan waktu, minat, kecamatan, dan lokasi tidak hilang saat pengguna berpindah tampilan.
 */
export function useFilterPenemuan() {
  const [waktu, setWaktu] = useState<RentangWaktu>("hari_ini");
  const [minat, setMinat] = useState("");
  const [minatTeks, setMinatTeks] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [lokasiSaya, setLokasiSaya] = useState<LatLng | null>(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);
  const [pesanLokasi, setPesanLokasi] = useState<string | null>(null);

  const kataKunci = minat.trim();
  useEffect(() => {
    const penunda = window.setTimeout(() => setMinatTeks(kataKunci), JEDA_KETIK_MS);
    return () => window.clearTimeout(penunda);
  }, [kataKunci]);

  const cariLokasiSaya = useCallback(() => {
    if (!navigator.geolocation) {
      setPesanLokasi("Peramban ini tidak dapat membagikan lokasi. Pilih area secara manual.");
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
            ? "Izin lokasi ditolak. Aktifkan izin lokasi di peramban, atau pilih area secara manual."
            : "Lokasi Anda belum ditemukan. Coba lagi atau pilih area secara manual.",
        );
      },
      { timeout: BATAS_WAKTU_LOKASI_MS },
    );
  }, []);

  return {
    waktu,
    minat,
    minatTeks,
    area,
    lokasiSaya,
    mencariLokasi,
    pesanLokasi,
    setWaktu,
    setMinat,
    setArea,
    cariLokasiSaya,
  };
}

export type FilterPenemuan = ReturnType<typeof useFilterPenemuan>;

"use client";

import { useCallback, useState } from "react";
import type { LatLng } from "@/contracts/common";
import { MAKS_MINAT_FILTER, type RentangWaktu } from "@/contracts";

const BATAS_WAKTU_LOKASI_MS = 10_000;

/**
 * Filter yang dipakai bersama oleh Peta dan Daftar. Disimpan di atas kedua tampilan supaya
 * pilihan waktu, minat, kecamatan, dan lokasi tidak hilang saat pengguna berpindah tampilan.
 */
export function useFilterPenemuan() {
  const [waktu, setWaktu] = useState<RentangWaktu>("hari_ini");
  const [minat, setMinat] = useState<string[]>([]);
  const [area, setArea] = useState<string | null>(null);
  const [lokasiSaya, setLokasiSaya] = useState<LatLng | null>(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);
  const [pesanLokasi, setPesanLokasi] = useState<string | null>(null);

  const ubahMinat = useCallback((id: string) => {
    setMinat((sekarang) => {
      if (sekarang.includes(id)) return sekarang.filter((x) => x !== id);
      if (sekarang.length >= MAKS_MINAT_FILTER) return sekarang;
      return [...sekarang, id];
    });
  }, []);

  const cariLokasiSaya = useCallback(() => {
    if (!navigator.geolocation) {
      setPesanLokasi("Peramban ini tidak bisa membagikan lokasi. Pilih area secara manual.");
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
            : "Lokasimu belum ditemukan. Coba lagi, atau pilih area secara manual.",
        );
      },
      { timeout: BATAS_WAKTU_LOKASI_MS },
    );
  }, []);

  return {
    waktu,
    minat,
    area,
    lokasiSaya,
    mencariLokasi,
    pesanLokasi,
    setWaktu,
    ubahMinat,
    setArea,
    cariLokasiSaya,
  };
}

export type FilterPenemuan = ReturnType<typeof useFilterPenemuan>;

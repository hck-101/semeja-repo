"use client";

import { useCallback, useState } from "react";
import type { LatLng } from "@/contracts/common";
import type { RentangWaktu } from "@/contracts/enums";
import type { IsianPencarianMeja } from "./PencarianMeja";

const BATAS_WAKTU_LOKASI_MS = 10_000;

/**
 * Filter yang dipakai bersama oleh Peta dan Daftar. Disimpan di atas kedua tampilan supaya
 * pilihan waktu, minat, daerah, dan lokasi tidak hilang saat pengguna berpindah tampilan.
 */
export function useFilterPenemuan() {
  const [waktu, setWaktu] = useState<RentangWaktu>("hari_ini");
  const [isian, setIsian] = useState<IsianPencarianMeja>({ minatTeks: "", daerah: "" });
  const [pencarian, setPencarian] = useState({ minatTeks: "", area: null as string | null, versi: 0 });
  const [lokasiSaya, setLokasiSaya] = useState<LatLng | null>(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);
  const [pesanLokasi, setPesanLokasi] = useState<string | null>(null);

  function cariMeja() {
    const minatTeks = isian.minatTeks.trim();
    const daerah = isian.daerah.trim();
    setIsian({ minatTeks, daerah });
    setPencarian(({ versi }) => ({ minatTeks, area: daerah || null, versi: versi + 1 }));
  }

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
    isian,
    pencarian,
    lokasiSaya,
    mencariLokasi,
    pesanLokasi,
    setWaktu,
    setIsian,
    cariMeja,
    cariLokasiSaya,
  };
}

export type FilterPenemuan = ReturnType<typeof useFilterPenemuan>;

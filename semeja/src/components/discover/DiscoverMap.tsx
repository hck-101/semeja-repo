"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import type { z } from "zod";
import type { Minat } from "@/contracts/akun";
import type { LatLng } from "@/contracts/common";
import type { AreaPeta, PetaRespons, TitikPeta } from "@/contracts/discover";
import type { RentangWaktu } from "@/contracts/enums";
import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverMapFilters } from "./DiscoverMapFilters";
import { DiscoverMapSelectionSheet, type Selection } from "./DiscoverMapSelectionSheet";
import { useDiscoverMap, type BatasPeta } from "./useDiscoverMap";
import "./discover-map.css";

type Waktu = z.infer<typeof RentangWaktu>;

const BATAS_MAKS_MINAT = 20;

// Jakarta Selatan: area uji coba MVP. Batas ini langsung diganti oleh batas nyata saat Leaflet siap.
const BATAS_AWAL: BatasPeta = { swLat: -6.36, swLng: 106.70, neLat: -6.16, neLng: 106.91 };

const LeafletCanvas = dynamic(() => import("./DiscoverMapCanvas"), {
  ssr: false,
  loading: () => <div className="discover-map__canvas-loading" aria-label="Menyiapkan peta" />,
});

function pesanLokasiGagal(code: number): string {
  if (code === 1) return "Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser.";
  if (code === 2) return "Lokasi perangkat tidak tersedia. Periksa GPS lalu coba lagi.";
  if (code === 3) return "Pencarian lokasi terlalu lama. Coba lagi.";
  return "Browser tidak mendukung akses lokasi.";
}

function hitungMeja(data: PetaRespons | null): number {
  if (!data) return 0;
  const diTitik = data.titik.reduce((jumlah, titik) => jumlah + titik.meja.length, 0);
  const diArea = data.area.reduce((jumlah, area) => jumlah + area.jumlahMeja, 0);
  return diTitik + diArea;
}

export function DiscoverMap({ accessToken, minatOptions }: { accessToken: string; minatOptions: Minat[] }) {
  const [bounds, setBounds] = useState<BatasPeta>(BATAS_AWAL);
  const [waktu, setWaktu] = useState<Waktu>("hari_ini");
  const [minat, setMinat] = useState<string[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [focusLocation, setFocusLocation] = useState<LatLng | null>(null);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const map = useDiscoverMap({ accessToken, bounds, waktu, minat });
  const totalMeja = hitungMeja(map.data);

  const onBoundsChange = useCallback((nextBounds: BatasPeta) => {
    setBounds(nextBounds);
    setSelection(null);
  }, []);
  const onSelectPlace = useCallback((titik: TitikPeta) => {
    setSelection({ title: titik.nama, detail: titik.alamat, meja: titik.meja });
  }, []);
  const onSelectArea = useCallback((area: AreaPeta) => {
    setSelection({ title: area.kecamatan, detail: `${area.label} · ${area.jumlahMeja} Meja privat`, meja: area.meja });
  }, []);

  function toggleMinat(id: string) {
    setSelection(null);
    setMinat((selected) => {
      if (selected.includes(id)) return selected.filter((item) => item !== id);
      return selected.length < BATAS_MAKS_MINAT ? [...selected, id] : selected;
    });
  }

  function changeWaktu(value: Waktu) {
    setSelection(null);
    setWaktu(value);
  }

  function focusOnUser() {
    if (!navigator.geolocation) {
      setLocationMessage("Browser tidak mendukung akses lokasi.");
      return;
    }

    setLocationMessage("Mencari lokasi perangkat…");
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFocusLocation({ lat: coords.latitude, lng: coords.longitude });
        setLocationMessage(null);
        setIsLocating(false);
      },
      (error) => {
        setLocationMessage(pesanLokasiGagal(error.code));
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  return (
    <section aria-label="Peta penemuan Meja" className="discover-map-shell">
      <DiscoverHeader fetchState={map.fetchState} totalMeja={totalMeja} />
      <div className="discover-map__toolbar">
        <DiscoverMapFilters
          waktu={waktu}
          minat={minat}
          minatOptions={minatOptions}
          isLocating={isLocating}
          onWaktuChange={changeWaktu}
          onToggleMinat={toggleMinat}
          onLocate={focusOnUser}
        />
      </div>

      <div className="discover-map__stage">
        <LeafletCanvas
          data={map.data}
          focusLocation={focusLocation}
          onBoundsChange={onBoundsChange}
          onSelectPlace={onSelectPlace}
          onSelectArea={onSelectArea}
        />
        {locationMessage && <p role="status" className="discover-map__location-message">{locationMessage}</p>}
        {map.fetchState === "error" && (
          <div role="alert" className="discover-map__notice discover-map__notice--error">
            <p className="discover-map__notice-title">Peta belum tersambung</p>
            <p>{map.message}</p>
            <button type="button" onClick={map.retry} className="discover-map__action discover-map__action--cream">
              Muat ulang peta
            </button>
          </div>
        )}
        {map.fetchState === "success" && totalMeja === 0 && (
          <div className="discover-map__notice discover-map__notice--empty">
            <p className="discover-map__notice-title">Belum ada Meja di area ini.</p>
            <p>Geser peta atau ubah waktu dan minat untuk mencari area lain.</p>
          </div>
        )}
        {selection && <DiscoverMapSelectionSheet selection={selection} onClose={() => setSelection(null)} />}
      </div>

      <p className="discover-map__attribution">PETA © OPENSTREETMAP CONTRIBUTORS · DATA LOKASI © GEOAPIFY</p>
    </section>
  );
}

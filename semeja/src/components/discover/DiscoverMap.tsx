"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { DiscoverMapResponse } from "@/contracts/discover";
import type { LatLng } from "@/contracts/common";
import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverToolbar } from "./DiscoverToolbar";
import { DiscoverMapSelectionSheet, type Selection } from "./DiscoverMapSelectionSheet";
import { DiscoverListView } from "./DiscoverListView";
import { useDiscoverList } from "./useDiscoverList";
import { useDiscoverMap } from "./useDiscoverMap";
import "./discover-map.css";

type MinatOption = { id: string; nama: string };
type Props = { accessToken: string; minatOptions: MinatOption[] };
type Bounds = { swLat: number; swLng: number; neLat: number; neLng: number };
type WaktuFilter = "sekarang" | "hari_ini" | "minggu_ini";
type ViewMode = "peta" | "daftar";

const INITIAL_BOUNDS: Bounds = {
  swLat: -6.36,
  swLng: 106.70,
  neLat: -6.16,
  neLng: 106.91,
};

const LeafletCanvas = dynamic(() => import("./DiscoverMapCanvas"), {
  ssr: false,
  loading: () => <div className="discover-map__canvas-loading" aria-label="Menyiapkan peta" />,
});

function errorText(code: number): string {
  if (code === 1) return "Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser.";
  if (code === 2) return "Lokasi perangkat tidak tersedia. Periksa GPS lalu coba lagi.";
  if (code === 3) return "Pencarian lokasi terlalu lama. Coba lagi.";
  return "Browser tidak mendukung akses lokasi.";
}

export function DiscoverMap({ accessToken, minatOptions }: Props) {
  const [bounds, setBounds] = useState<Bounds>(INITIAL_BOUNDS);
  const [view, setView] = useState<ViewMode>("peta");
  const [waktu, setWaktu] = useState<WaktuFilter>("hari_ini");
  const [area, setArea] = useState("");
  const [minat, setMinat] = useState<string[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [focusLocation, setFocusLocation] = useState<LatLng | null>(null);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const map = useDiscoverMap({ accessToken, bounds, waktu, minat, enabled: view === "peta" });
  const list = useDiscoverList({
    accessToken,
    area,
    origin: focusLocation,
    waktu,
    minat,
    enabled: view === "daftar",
  });

  const onBoundsChange = useCallback((nextBounds: Bounds) => {
    setBounds(nextBounds);
    setSelection(null);
  }, []);
  const onSelectPlace = useCallback((place: DiscoverMapResponse["titik"][number]) => {
    setSelection({ title: place.nama, detail: place.alamat, meja: place.meja });
  }, []);
  const onSelectArea = useCallback((area: DiscoverMapResponse["area"][number]) => {
    setSelection({ title: area.kecamatan, detail: area.label, meja: area.meja });
  }, []);

  function toggleMinat(id: string) {
    setSelection(null);
    setMinat((selected) => selected.includes(id)
      ? selected.filter((item) => item !== id)
      : selected.length < 20 ? [...selected, id] : selected);
  }

  function changeWaktu(value: WaktuFilter) {
    setSelection(null);
    setWaktu(value);
  }

  function changeView(value: ViewMode) {
    setView(value);
    setSelection(null);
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
        setLocationMessage(errorText(error.code));
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  const totalMeja = view === "peta"
    ? map.data ? map.data.titik.reduce((count, point) => count + point.meja.length, 0)
      + map.data.area.reduce((count, item) => count + item.jumlahMeja, 0) : 0
    : list.data?.data.reduce((count, group) => count + group.meja.length, 0) ?? 0;
  const fetchState = view === "peta" ? map.fetchState : list.fetchState;

  return (
    <section aria-label="Peta penemuan Meja" className="discover-map-shell">
      <DiscoverHeader view={view} fetchState={fetchState} totalMeja={totalMeja} onViewChange={changeView} />
      <DiscoverToolbar
        view={view}
        waktu={waktu}
        minat={minat}
        minatOptions={minatOptions}
        area={area}
        isLocating={isLocating}
        onWaktuChange={changeWaktu}
        onToggleMinat={toggleMinat}
        onLocate={focusOnUser}
        onAreaChange={setArea}
      />

      {view === "peta" ? (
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
              <button type="button" onClick={map.retry} className="discover-map__action discover-map__action--cream">Muat ulang peta</button>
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
      ) : (
        <div className="discover-map__list-stage">
          <DiscoverListView
            data={list.data}
            fetchState={list.fetchState}
            message={list.message}
            moreMessage={list.moreMessage}
            isLoadingMore={list.isLoadingMore}
            hasSearchArea={Boolean(area.trim() || focusLocation)}
            onRetry={list.retry}
            onLoadMore={list.loadMore}
          />
          {locationMessage && <p role="status" className="discover-map__list-more-error">{locationMessage}</p>}
        </div>
      )}

      {view === "peta" && <p className="discover-map__attribution">PETA © OPENSTREETMAP CONTRIBUTORS · DATA LOKASI © GEOAPIFY</p>}
    </section>
  );
}

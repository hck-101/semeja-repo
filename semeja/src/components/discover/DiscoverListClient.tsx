"use client";

import { useState } from "react";
import type { z } from "zod";
import type { Minat } from "@/contracts/akun";
import type { LatLng } from "@/contracts/common";
import type { RentangWaktu } from "@/contracts/enums";
import { DiscoverListFilters } from "./DiscoverListFilters";
import { DiscoverListView } from "./DiscoverListView";
import { DiscoverViewSwitch } from "./DiscoverViewSwitch";
import { useDiscoverList } from "./useDiscoverList";
import "./discover-list.css";

type Waktu = z.infer<typeof RentangWaktu>;
type LocationState =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; point: LatLng };

function locationErrorMessage(code: number): string {
  if (code === 1) return "Izin lokasi ditolak. Masukkan area secara manual atau izinkan lokasi di pengaturan browser.";
  if (code === 2) return "Lokasi perangkat tidak ditemukan. Coba lagi atau masukkan area secara manual.";
  if (code === 3) return "Pencarian lokasi melewati batas waktu. Coba lagi.";
  return "Lokasi perangkat tidak tersedia. Masukkan area secara manual.";
}

export function DiscoverListClient({ accessToken, minat }: { accessToken: string; minat: Minat[] }) {
  const [area, setArea] = useState("");
  const [waktu, setWaktu] = useState<Waktu>("hari_ini");
  const [selectedMinat, setSelectedMinat] = useState<string[]>([]);
  const [location, setLocation] = useState<LocationState>({ state: "idle" });
  const origin = location.state === "ready" ? location.point : null;
  const hasSearchArea = Boolean(area.trim() || origin);
  const result = useDiscoverList({
    accessToken,
    area,
    origin,
    waktu,
    minat: selectedMinat,
    enabled: true,
  });

  function requestDeviceLocation() {
    if (!navigator.geolocation) {
      setLocation({ state: "error", message: "Browser ini tidak menyediakan lokasi perangkat. Masukkan area secara manual." });
      return;
    }

    setLocation({ state: "loading" });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setLocation({ state: "ready", point: { lat: coords.latitude, lng: coords.longitude } }),
      ({ code }) => setLocation({ state: "error", message: locationErrorMessage(code) }),
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 10_000 },
    );
  }

  function changeMinat(id: string, selected: boolean) {
    setSelectedMinat((current) => {
      if (selected) return current.length < 20 && !current.includes(id) ? [...current, id] : current;
      return current.filter((selectedId) => selectedId !== id);
    });
  }

  function resetSearch() {
    setArea("");
    setWaktu("hari_ini");
    setSelectedMinat([]);
    setLocation({ state: "idle" });
  }

  return (
    <div className="discover-list">
      <header className="discover-list__page-heading">
        <div>
          <p className="discover-list__eyebrow">JELAJAH / DAFTAR</p>
          <h1 className="page-title">Daftar Meja</h1>
          <p>Cari sesi belajar terbuka di area dan waktu yang cocok.</p>
        </div>
        <DiscoverViewSwitch active="daftar" />
      </header>

      <DiscoverListFilters
        area={area}
        waktu={waktu}
        minat={minat}
        selectedMinat={selectedMinat}
        isLocating={location.state === "loading"}
        locationMessage={location.state === "error" ? location.message : null}
        hasOrigin={origin !== null}
        onAreaChange={setArea}
        onWaktuChange={setWaktu}
        onMinatChange={changeMinat}
        onUseLocation={requestDeviceLocation}
        onClearLocation={() => setLocation({ state: "idle" })}
      />

      <section className="discover-list__results" aria-labelledby="discover-results-title">
        <div className="discover-list__results-heading">
          <div>
            <p className="discover-list__eyebrow">HASIL / 02</p>
            <h2 id="discover-results-title">Daftar Meja</h2>
          </div>
          <p>{origin ? "Jarak terdekat" : "Waktu mulai"}</p>
        </div>
        <DiscoverListView
          data={result.data}
          fetchState={result.fetchState}
          message={result.message}
          moreMessage={result.moreMessage}
          isLoadingMore={result.isLoadingMore}
          hasSearchArea={hasSearchArea}
          onRetry={result.retry}
          onLoadMore={result.loadMore}
          onUseLocation={requestDeviceLocation}
          onResetSearch={resetSearch}
        />
      </section>
    </div>
  );
}

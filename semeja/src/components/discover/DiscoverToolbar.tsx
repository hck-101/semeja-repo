"use client";

import { DiscoverMapFilters } from "./DiscoverMapFilters";

type Props = {
  view: "peta" | "daftar";
  waktu: "sekarang" | "hari_ini" | "minggu_ini";
  minat: string[];
  minatOptions: { id: string; nama: string }[];
  area: string;
  isLocating: boolean;
  onWaktuChange: (waktu: "sekarang" | "hari_ini" | "minggu_ini") => void;
  onToggleMinat: (id: string) => void;
  onLocate: () => void;
  onAreaChange: (area: string) => void;
};

export function DiscoverToolbar({
  view,
  waktu,
  minat,
  minatOptions,
  area,
  isLocating,
  onWaktuChange,
  onToggleMinat,
  onLocate,
  onAreaChange,
}: Props) {
  return (
    <div className="discover-map__toolbar">
      <DiscoverMapFilters
        waktu={waktu}
        minat={minat}
        minatOptions={minatOptions}
        isLocating={isLocating}
        onWaktuChange={onWaktuChange}
        onToggleMinat={onToggleMinat}
        onLocate={onLocate}
      />
      {view === "daftar" && (
        <label className="discover-map__area-search">
          <span className="discover-map__sr-only">Kecamatan atau area</span>
          <input
            value={area}
            onChange={(event) => onAreaChange(event.target.value)}
            maxLength={80}
            placeholder="Kecamatan / area"
            aria-label="Cari Meja berdasarkan kecamatan atau area"
          />
        </label>
      )}
    </div>
  );
}

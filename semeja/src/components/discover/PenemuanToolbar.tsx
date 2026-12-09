"use client";

import { DiscoverMapFilters } from "./DiscoverMapFilters";
import { PencarianMeja } from "./PencarianMeja";
import type { FilterPenemuan } from "./useFilterPenemuan";

export function PenemuanToolbar({ filter }: { filter: FilterPenemuan }) {
  return (
    <div className="discover-map__toolbar">
      <DiscoverMapFilters
        waktu={filter.waktu}
        isLocating={filter.mencariLokasi}
        onWaktuChange={filter.setWaktu}
        onLocate={filter.cariLokasiSaya}
        locationActive={Boolean(filter.lokasiSaya)}
      />
      <PencarianMeja isian={filter.isian} onUbah={filter.setIsian} onCari={filter.cariMeja} />
      {filter.pesanLokasi && (
        <p role="status" className="discover-map__location-message">
          {filter.pesanLokasi}
        </p>
      )}
    </div>
  );
}

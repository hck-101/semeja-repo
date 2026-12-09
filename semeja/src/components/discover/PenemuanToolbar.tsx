"use client";

import { type FormEvent, useState } from "react";
import { DiscoverMapFilters } from "./DiscoverMapFilters";
import type { FilterPenemuan } from "./useFilterPenemuan";

export function PenemuanToolbar({ filter }: { filter: FilterPenemuan }) {
  const [kecamatan, setKecamatan] = useState(filter.area ?? "");

  function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bersih = kecamatan.trim();
    setKecamatan(bersih);
    filter.setArea(bersih || null);
  }

  return (
    <div className="discover-map__toolbar">
      <DiscoverMapFilters
        waktu={filter.waktu}
        minat={filter.minat}
        isLocating={filter.mencariLokasi}
        onWaktuChange={filter.setWaktu}
        onMinatChange={filter.setMinat}
        onLocate={filter.cariLokasiSaya}
        locationActive={Boolean(filter.lokasiSaya)}
      />
      <form className="discover-map__area-form" role="search" onSubmit={kirim}>
        <label className="discover-map__sr-only" htmlFor="cari-kecamatan">Kecamatan</label>
        <input
          id="cari-kecamatan"
          type="search"
          value={kecamatan}
          onChange={(event) => setKecamatan(event.target.value)}
          maxLength={80}
          placeholder="Kecamatan, misal Tebet"
          className="discover-map__filter-control discover-map__area-input"
          autoComplete="off"
        />
        <button type="submit" className="discover-map__filter-control">Cari</button>
      </form>
      {filter.pesanLokasi && (
        <p role="status" className="discover-map__location-message">
          {filter.pesanLokasi}
        </p>
      )}
    </div>
  );
}

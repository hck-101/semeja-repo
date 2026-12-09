"use client";

import { type FormEvent, useState } from "react";
import type { useDaftarMinat } from "@/lib/akun-client";
import { DiscoverMapFilters } from "./DiscoverMapFilters";
import type { FilterPenemuan } from "./useFilterPenemuan";

type Props = {
  filter: FilterPenemuan;
  minat: ReturnType<typeof useDaftarMinat>;
};

export function PenemuanToolbar({ filter, minat }: Props) {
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
        minatOptions={minat.minat ?? []}
        isLocating={filter.mencariLokasi}
        onWaktuChange={filter.setWaktu}
        onToggleMinat={filter.ubahMinat}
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
      {minat.error && (
        <p role="status" className="discover-map__filter-hint">
          {minat.error}{" "}
          <button type="button" onClick={minat.muatUlang}>
            Muat ulang minat
          </button>
        </p>
      )}
      {filter.pesanLokasi && (
        <p role="status" className="discover-map__location-message">
          {filter.pesanLokasi}
        </p>
      )}
    </div>
  );
}

"use client";

import type { ReactNode } from "react";
import type { useDaftarMinat } from "@/lib/akun-client";
import { DiscoverMapFilters } from "./DiscoverMapFilters";
import type { FilterPenemuan } from "./useFilterPenemuan";

type Props = {
  filter: FilterPenemuan;
  minat: ReturnType<typeof useDaftarMinat>;
  /** Kontrol tambahan khusus satu tampilan, misalnya pencarian kecamatan di Daftar. */
  children?: ReactNode;
};

export function PenemuanToolbar({ filter, minat, children }: Props) {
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
      {children}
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

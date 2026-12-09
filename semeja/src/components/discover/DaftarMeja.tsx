"use client";

import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverListView } from "./DiscoverListView";
import { PenemuanToolbar } from "./PenemuanToolbar";
import { RekomendasiMeja } from "./RekomendasiMeja";
import { useDaftarMeja } from "./useDaftarMeja";
import { useRekomendasiMeja } from "./useRekomendasiMeja";
import type { FilterPenemuan } from "./useFilterPenemuan";

type Props = {
  accessToken: string;
  filter: FilterPenemuan;
  onViewChange: (view: "peta" | "daftar") => void;
};

export function DaftarMeja({ accessToken, filter, onViewChange }: Props) {
  const { minatTeks, area, versi } = filter.pencarian;
  const daftar = useDaftarMeja(accessToken, {
    waktu: filter.waktu,
    minatTeks,
    area,
    lokasi: filter.lokasiSaya,
    versi,
  });
  const rekomendasi = useRekomendasiMeja(accessToken, {
    waktu: filter.waktu,
    area: minatTeks ? null : area,
    lokasi: minatTeks ? null : filter.lokasiSaya,
  });

  return (
    <div className="discover-map-shell">
      <DiscoverHeader fetchState={daftar.status} totalMeja={daftar.totalMeja} view="daftar" onViewChange={onViewChange} />
      <PenemuanToolbar filter={filter} />

      <div className="discover-map__list-stage">
        {!minatTeks && <RekomendasiMeja keadaan={rekomendasi.keadaan} onRetry={rekomendasi.muatUlang} />}
        <DiscoverListView
          data={daftar.data}
          fetchState={daftar.status}
          message={daftar.pesan}
          moreMessage={daftar.muatLagi.state === "error" ? daftar.muatLagi.message : null}
          isLoadingMore={daftar.muatLagi.state === "loading"}
          hasSearchArea={daftar.adaPencarian}
          onRetry={daftar.muatUlang}
          onLoadMore={() => void daftar.muatBerikutnya()}
        />
      </div>
    </div>
  );
}

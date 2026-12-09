"use client";

import type { useDaftarMinat } from "@/lib/akun-client";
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
  minat: ReturnType<typeof useDaftarMinat>;
  onViewChange: (view: "peta" | "daftar") => void;
};

export function DaftarMeja({ accessToken, filter, minat, onViewChange }: Props) {
  const daftar = useDaftarMeja(accessToken, {
    waktu: filter.waktu,
    minat: filter.minat,
    area: filter.area,
    lokasi: filter.lokasiSaya,
  });
  const rekomendasi = useRekomendasiMeja(accessToken, {
    waktu: filter.waktu,
    area: filter.area,
    lokasi: filter.lokasiSaya,
  });

  return (
    <div className="discover-map-shell">
      <DiscoverHeader fetchState={daftar.status} totalMeja={daftar.totalMeja} view="daftar" onViewChange={onViewChange} />
      <PenemuanToolbar filter={filter} minat={minat} />

      <div className="discover-map__list-stage">
        <RekomendasiMeja keadaan={rekomendasi.keadaan} onRetry={rekomendasi.muatUlang} />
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

"use client";

import { type FormEvent, useState } from "react";
import type { useDaftarMinat } from "@/lib/akun-client";
import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverListView } from "./DiscoverListView";
import { PenemuanToolbar } from "./PenemuanToolbar";
import { RekomendasiMeja } from "./RekomendasiMeja";
import { useDaftarMeja } from "./useDaftarMeja";
import { useRekomendasiMeja } from "./useRekomendasiMeja";
import type { FilterPenemuan } from "./useFilterPenemuan";

/** Sama dengan batas `area` di DaftarQuery; lebih dari ini ditolak API. */
const MAKS_PANJANG_AREA = 80;

type Props = {
  accessToken: string;
  filter: FilterPenemuan;
  minat: ReturnType<typeof useDaftarMinat>;
  onViewChange: (view: "peta" | "daftar") => void;
};

function CariKecamatan({ area, onCari }: { area: string | null; onCari: (area: string | null) => void }) {
  const [teks, setTeks] = useState(area ?? "");

  function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const bersih = teks.trim();
    setTeks(bersih);
    onCari(bersih || null);
  }

  return (
    <form className="discover-map__area-form" role="search" onSubmit={kirim}>
      <label className="discover-map__sr-only" htmlFor="cari-kecamatan">Kecamatan</label>
      <input
        id="cari-kecamatan"
        type="search"
        value={teks}
        onChange={(event) => setTeks(event.target.value)}
        maxLength={MAKS_PANJANG_AREA}
        placeholder="Kecamatan, misal Tebet"
        className="discover-map__filter-control discover-map__area-input"
        autoComplete="off"
      />
      <button type="submit" className="discover-map__filter-control">Cari</button>
    </form>
  );
}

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
      <PenemuanToolbar filter={filter} minat={minat}>
        <CariKecamatan area={filter.area} onCari={filter.setArea} />
      </PenemuanToolbar>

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

"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { useDaftarMinat } from "@/lib/akun-client";
import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverMapSelectionSheet, type Selection } from "./DiscoverMapSelectionSheet";
import { PenemuanToolbar } from "./PenemuanToolbar";
import type { FilterPenemuan } from "./useFilterPenemuan";
import { usePetaMeja } from "./usePetaMeja";

// Leaflet menyentuh window saat dimuat, jadi kanvas tidak boleh dirender di server.
const PetaKanvas = dynamic(() => import("./DiscoverMapCanvas"), {
  ssr: false,
  loading: () => (
    <p role="status" className="discover-map__canvas-loading">
      Menyiapkan peta…
    </p>
  ),
});

/** Kunci pilihan: id tempat untuk titik, nama kecamatan untuk area privat. */
type KunciPilihan = { jenis: "tempat"; id: string } | { jenis: "area"; kecamatan: string };

type Props = {
  accessToken: string;
  filter: FilterPenemuan;
  minat: ReturnType<typeof useDaftarMinat>;
  onViewChange: (view: "peta" | "daftar") => void;
};

export function PetaMeja({ accessToken, filter, minat, onViewChange }: Props) {
  const peta = usePetaMeja(accessToken, filter.waktu, filter.minat, filter.area);
  const [kunci, setKunci] = useState<KunciPilihan | null>(null);

  // Pilihan diturunkan dari data terbaru: kalau Meja-nya hilang setelah peta digeser, panelnya ikut tertutup.
  const pilihan = useMemo<Selection | null>(() => {
    if (!kunci || !peta.data) return null;

    if (kunci.jenis === "tempat") {
      const titik = peta.data.titik.find((item) => item.tempatId === kunci.id);
      if (!titik) return null;
      return {
        title: titik.nama,
        detail: `${titik.meja.length} Meja di tempat ini`,
        meja: titik.meja,
      };
    }

    const area = peta.data.area.find((item) => item.kecamatan === kunci.kecamatan);
    if (!area) return null;
    return {
      title: area.label,
      detail: `${area.jumlahMeja} Meja privat · alamat hanya untuk anggota Grup`,
      meja: area.meja,
    };
  }, [kunci, peta.data]);

  const kosong = peta.status === "success" && peta.totalMeja === 0;

  return (
    <div className="discover-map-shell">
      <DiscoverHeader fetchState={peta.status} totalMeja={peta.totalMeja} view="peta" onViewChange={onViewChange} />
      <PenemuanToolbar filter={filter} minat={minat} />

      <div className="discover-map__stage">
        <PetaKanvas
          data={peta.data}
          focusLocation={filter.lokasiSaya}
          onBoundsChange={peta.setBatas}
          onSelectPlace={(titik) => setKunci({ jenis: "tempat", id: titik.tempatId })}
          onSelectArea={(area) => setKunci({ jenis: "area", kecamatan: area.kecamatan })}
        />

        {peta.pesan && (
          <div role="alert" className="discover-map__notice discover-map__notice--error">
            <p className="discover-map__notice-title">Peta belum terbarui</p>
            <p>{peta.pesan}</p>
            <button type="button" onClick={peta.muatUlang}>
              Coba lagi
            </button>
          </div>
        )}

        {kosong && !peta.pesan && (
          <div role="status" className="discover-map__notice discover-map__notice--empty">
            <p className="discover-map__notice-title">Belum ada Meja di sini</p>
            <p>Geser peta atau ubah filter kecamatan, waktu, dan minat.</p>
          </div>
        )}
      </div>

      {pilihan && <DiscoverMapSelectionSheet selection={pilihan} onClose={() => setKunci(null)} />}
    </div>
  );
}

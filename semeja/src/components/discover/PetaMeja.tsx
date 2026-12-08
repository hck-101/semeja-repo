"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useDaftarMinat } from "@/lib/akun-client";
import { DiscoverHeader } from "./DiscoverHeader";
import { DiscoverMapFilters } from "./DiscoverMapFilters";
import { DiscoverMapSelectionSheet, type Selection } from "./DiscoverMapSelectionSheet";
import { usePetaMeja } from "./usePetaMeja";
import "./discover-map.css";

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

export function PetaMeja({ accessToken }: { accessToken: string }) {
  const peta = usePetaMeja(accessToken);
  const minat = useDaftarMinat();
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
      <DiscoverHeader fetchState={peta.status} totalMeja={peta.totalMeja} />

      <div className="discover-map__toolbar">
        <DiscoverMapFilters
          waktu={peta.waktu}
          minat={peta.minat}
          minatOptions={minat.minat ?? []}
          isLocating={peta.mencariLokasi}
          onWaktuChange={peta.setWaktu}
          onToggleMinat={peta.ubahMinat}
          onLocate={peta.cariLokasiSaya}
          locationActive={Boolean(peta.lokasiSaya)}
        />
        {minat.error && (
          <p role="status" className="discover-map__filter-hint">
            {minat.error}{" "}
            <button type="button" onClick={minat.muatUlang}>
              Muat ulang minat
            </button>
          </p>
        )}
        {peta.pesanLokasi && (
          <p role="status" className="discover-map__location-message">
            {peta.pesanLokasi}
          </p>
        )}
      </div>

      <div className="discover-map__stage">
        <PetaKanvas
          data={peta.data}
          focusLocation={peta.lokasiSaya}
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
            <p>Geser peta ke area lain, atau ganti filter waktu dan minat.</p>
          </div>
        )}
      </div>

      {pilihan && <DiscoverMapSelectionSheet selection={pilihan} onClose={() => setKunci(null)} />}
    </div>
  );
}

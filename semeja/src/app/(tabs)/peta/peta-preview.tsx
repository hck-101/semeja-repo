"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { DiscoverHeader } from "@/components/discover/DiscoverHeader";
import { DiscoverListView } from "@/components/discover/DiscoverListView";
import { DiscoverMapFilters } from "@/components/discover/DiscoverMapFilters";
import { DiscoverMapSelectionSheet, type Selection } from "@/components/discover/DiscoverMapSelectionSheet";
import "@/components/discover/discover-map.css";
import { areaContoh, hasilContoh, minatContoh, type WaktuMeja } from "../_meja/meja-contoh";
import { useMejaPreview } from "../_meja/meja-preview-store";
import { gambarPetaContoh } from "./peta-contoh";
import styles from "./peta.module.css";

const DiscoverMapCanvas = dynamic(() => import("@/components/discover/DiscoverMapCanvas"), {
  ssr: false,
  loading: () => <div className="discover-map__canvas-loading" role="status" aria-label="Memuat peta" />,
});

export function PetaPreview() {
  const [view, setView] = useState<"peta" | "daftar">("peta");
  const [waktu, setWaktu] = useState<WaktuMeja>("minggu_ini");
  const [minat, setMinat] = useState<string[]>([]);
  const [area, setArea] = useState("");
  const [pilihan, setPilihan] = useState<string | null>("awal");
  const { semuaMeja } = useMejaPreview();
  const { peta, daftar, jumlah } = useMemo(() => hasilContoh(waktu, minat, area, semuaMeja), [waktu, minat, area, semuaMeja]);

  const lokasi = [
    ...peta.titik.map((point) => ({
      id: point.tempatId,
      title: point.nama,
      detail: point.meja[0]?.lokasi.tingkat === "persis" ? point.meja[0].lokasi.tempat.alamat : "",
      meja: point.meja,
    })),
    ...peta.area.map((item) => ({
      id: item.kecamatan,
      title: item.label,
      detail: "Alamat persis tersedia untuk anggota Grup.",
      meja: item.meja,
    })),
  ] satisfies (Selection & { id: string })[];
  const selection = pilihan === "awal" ? lokasi[0] : lokasi.find((item) => item.id === pilihan);

  function toggleMinat(id: string) {
    setMinat((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    setPilihan("awal");
  }

  function resetFilter() {
    setWaktu("minggu_ini");
    setMinat([]);
    setArea("");
    setPilihan("awal");
  }

  return (
    <div className={`discover-map-shell ${styles.preview}`}>
      <DiscoverHeader view={view} fetchState="success" totalMeja={jumlah} onViewChange={setView} />
      <div className={styles.toolbar}>
        <label className={`discover-map__filter-control ${styles.areaControl}`}>
          <span className="discover-map__sr-only">Filter area Meja</span>
          <select className="discover-map__select" value={area} onChange={(event) => {
            setArea(event.target.value);
            setPilihan("awal");
          }}>
            <option value="">Semua area</option>
            {areaContoh.map((nama) => <option key={nama}>{nama}</option>)}
          </select>
        </label>
        <DiscoverMapFilters
          waktu={waktu}
          minat={minat}
          minatOptions={minatContoh}
          isLocating={false}
          onWaktuChange={(value) => { setWaktu(value); setPilihan("awal"); }}
          onToggleMinat={toggleMinat}
        />
        {(area || minat.length > 0 || waktu !== "minggu_ini") && (
          <button type="button" className={styles.reset} onClick={resetFilter}>Hapus filter</button>
        )}
      </div>

      {view === "peta" ? (
        <div className={styles.layout}>
          <section className={styles.mapColumn} aria-label="Peta ilustrasi">
            <div className="discover-map__stage">
              <DiscoverMapCanvas
                data={peta}
                focusLocation={null}
                initialZoom={13}
                setupBasemap={gambarPetaContoh}
                onSelectPlace={(point) => setPilihan(point.tempatId)}
                onSelectArea={(item) => setPilihan(item.kecamatan)}
              />
            </div>
            <p className={styles.caption}>
              <span><span className={styles.pinKey} aria-hidden="true" /> Titik tempat</span>
              <span><span className={styles.areaKey} aria-hidden="true" /> Area privat</span>
              <span>Peta ilustrasi Jakarta Selatan</span>
            </p>
          </section>
          <div className={styles.side}>
            {lokasi.length > 0 && (
              <div className={styles.locationList} role="group" aria-label="Pilih lokasi Meja">
                {lokasi.map((item) => (
                  <button key={item.id} type="button" aria-pressed={selection?.id === item.id} onClick={() => setPilihan(item.id)}>
                    {item.title}
                  </button>
                ))}
              </div>
            )}
            {selection && <DiscoverMapSelectionSheet selection={selection} onClose={() => setPilihan(null)} />}
            {lokasi.length === 0 && (
              <div className="retro-panel" role="status">
                <p className={styles.empty}>Belum ada Meja yang cocok. Coba pilih area, waktu, atau minat lain.</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <DiscoverListView data={daftar} fetchState="success" message={null} moreMessage={null} isLoadingMore={false} hasSearchArea />
      )}
    </div>
  );
}

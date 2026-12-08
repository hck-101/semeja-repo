"use client";

import dynamic from "next/dynamic";
import { useMemo, useRef, useState } from "react";
import type { LatLng } from "@/contracts/common";
import { DiscoverHeader } from "@/components/discover/DiscoverHeader";
import { DiscoverListView } from "@/components/discover/DiscoverListView";
import { DiscoverMapFilters } from "@/components/discover/DiscoverMapFilters";
import { DiscoverMapSelectionSheet, type Selection } from "@/components/discover/DiscoverMapSelectionSheet";
import "@/components/discover/discover-map.css";
import { areaContoh, hasilContoh, lokasiContoh, lokasiUntukPengunjung, minatContoh, radiusSekitarMeter, type WaktuMeja } from "../_meja/meja-contoh";
import { useMejaPreview } from "../_meja/meja-preview-store";
import { mejaDiblokir, useGrupPreview } from "../grup/_ui/grup-preview-store";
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
  const [sekitar, setSekitar] = useState<{ lokasi: LatLng; contoh: boolean } | null>(null);
  const [mencariLokasi, setMencariLokasi] = useState(false);
  const [pesanLokasi, setPesanLokasi] = useState("");
  const permintaanLokasi = useRef(0);
  const [pilihan, setPilihan] = useState<string | null>("awal");
  const { semuaMeja } = useMejaPreview();
  const { diblokir, groups } = useGrupPreview();
  const { peta, daftar, jumlah } = useMemo(() => {
    const pengunjung = semuaMeja.filter(item => !mejaDiblokir(item.detail, diblokir)).map(item => {
      if (item.grup.visibilitas === "publik") return item;
      const anggota = groups.find(grup => grup.detail.id === item.grup.id)?.detail.saya.isAnggota ?? item.detail.keanggotaan.isAnggota;
      return anggota ? item : { ...item, ringkas: { ...item.ringkas, lokasi: lokasiUntukPengunjung(item.ringkas.lokasi) } };
    });
    return hasilContoh(waktu, minat, area, pengunjung, sekitar?.lokasi ?? null);
  }, [waktu, minat, area, semuaMeja, diblokir, groups, sekitar]);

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
  const adaFilter = area || sekitar || mencariLokasi || pesanLokasi || minat.length > 0 || waktu !== "minggu_ini";

  function toggleMinat(id: string) {
    setMinat((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    setPilihan("awal");
  }

  function resetFilter() {
    setWaktu("minggu_ini");
    setMinat([]);
    ubahArea("");
  }

  function ubahArea(value: string) {
    permintaanLokasi.current += 1;
    setMencariLokasi(false);
    setPesanLokasi("");
    setSekitar(null);
    setArea(value);
    setPilihan("awal");
  }

  function pakaiLokasi(lokasi: LatLng, contoh = false) {
    ubahArea("");
    setSekitar({ lokasi, contoh });
  }

  function cariLokasi() {
    if (!navigator.geolocation) {
      setPesanLokasi("Lokasi perangkat tidak tersedia di browser ini.");
      return;
    }
    const permintaan = ++permintaanLokasi.current;
    setMencariLokasi(true);
    setPesanLokasi("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (permintaan === permintaanLokasi.current) pakaiLokasi({ lat: coords.latitude, lng: coords.longitude });
    }, error => {
      if (permintaan !== permintaanLokasi.current) return;
      setMencariLokasi(false);
      setPesanLokasi(error.code === 1 ? "Izin lokasi ditolak. Aktifkan izin lokasi atau pilih area." : "Lokasi perangkat belum ditemukan. Coba lagi atau pilih area.");
    }, { timeout: 8000, maximumAge: 60_000 });
    setPilihan("awal");
  }

  return (
    <div className={`discover-map-shell ${styles.preview}`}>
      <DiscoverHeader view={view} fetchState="success" totalMeja={jumlah} onViewChange={setView} />
      <div className={styles.toolbar}>
        <label className={`discover-map__filter-control ${styles.areaControl}`}>
          <span className="discover-map__sr-only">Filter area Meja</span>
          <select className="discover-map__select" value={area} onChange={(event) => ubahArea(event.target.value)}>
            <option value="">Semua area</option>
            {areaContoh.map((nama) => <option key={nama}>{nama}</option>)}
          </select>
        </label>
        <DiscoverMapFilters
          waktu={waktu}
          minat={minat}
          minatOptions={minatContoh}
          isLocating={mencariLokasi}
          onWaktuChange={(value) => { setWaktu(value); setPilihan("awal"); }}
          onToggleMinat={toggleMinat}
          onLocate={cariLokasi}
          locationActive={Boolean(sekitar)}
        />
      </div>
      {adaFilter && (
        <div className={styles.filterStatus}>
          {pesanLokasi && (
            <>
              <p role="status">{pesanLokasi}</p>
              <button type="button" className={styles.reset} onClick={() => pakaiLokasi(lokasiContoh, true)}>Gunakan lokasi contoh</button>
            </>
          )}
          {sekitar && <p role="status">Dalam radius {radiusSekitarMeter / 1000} km dari {sekitar.contoh ? "lokasi contoh" : "lokasimu"}.</p>}
          <button type="button" className={styles.reset} onClick={resetFilter}>Hapus filter</button>
        </div>
      )}

      {view === "peta" ? (
        <div className={styles.layout}>
          <section className={styles.mapColumn} aria-label="Peta ilustrasi">
            <div className="discover-map__stage">
              <DiscoverMapCanvas
                data={peta}
                focusLocation={jumlah ? sekitar?.lokasi ?? null : null}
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

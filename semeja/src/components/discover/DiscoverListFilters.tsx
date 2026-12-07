"use client";

import type { Minat } from "@/contracts/akun";

type Waktu = "sekarang" | "hari_ini" | "minggu_ini";

function isWaktu(value: string): value is Waktu {
  return value === "sekarang" || value === "hari_ini" || value === "minggu_ini";
}

type Props = {
  area: string;
  waktu: Waktu;
  minat: Minat[];
  selectedMinat: string[];
  isLocating: boolean;
  locationMessage: string | null;
  hasOrigin: boolean;
  onAreaChange: (value: string) => void;
  onWaktuChange: (value: Waktu) => void;
  onMinatChange: (id: string, selected: boolean) => void;
  onUseLocation: () => void;
  onClearLocation: () => void;
};

export function DiscoverListFilters({
  area,
  waktu,
  minat,
  selectedMinat,
  isLocating,
  locationMessage,
  hasOrigin,
  onAreaChange,
  onWaktuChange,
  onMinatChange,
  onUseLocation,
  onClearLocation,
}: Props) {
  return (
    <section className="discover-list__filters" aria-labelledby="discover-filters-title">
      <div className="discover-list__filters-heading">
        <h2 id="discover-filters-title">Atur pencarian</h2>
        <span>FILTER / 01</span>
      </div>

      <div className="discover-list__filter-grid">
        <label className="discover-list__field">
          <span>Area atau kecamatan</span>
          <input
            type="search"
            value={area}
            maxLength={100}
            placeholder="Contoh: Jakarta Selatan"
            onChange={(event) => onAreaChange(event.target.value)}
            autoComplete="off"
          />
        </label>

        <label className="discover-list__field">
          <span>Waktu Meja</span>
          <select
            value={waktu}
            onChange={(event) => {
              if (isWaktu(event.target.value)) onWaktuChange(event.target.value);
            }}
          >
            <option value="sekarang">Berlangsung sekarang</option>
            <option value="hari_ini">Hari ini</option>
            <option value="minggu_ini">Minggu ini</option>
          </select>
        </label>

        <fieldset className="discover-list__field discover-list__interest-field">
          <legend>Minat belajar</legend>
          <details className="discover-list__interest-picker">
            <summary>
              {selectedMinat.length === 0 ? "Semua minat" : `${selectedMinat.length} minat dipilih`}
            </summary>
            <div className="discover-list__interest-options">
              {minat.map((interest) => {
                const checked = selectedMinat.includes(interest.id);
                return (
                  <label key={interest.id}>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && selectedMinat.length >= 20}
                      onChange={(event) => onMinatChange(interest.id, event.target.checked)}
                    />
                    <span>{interest.nama}</span>
                  </label>
                );
              })}
              {minat.length === 0 && <p>Minat belajar belum tersedia.</p>}
            </div>
          </details>
        </fieldset>
      </div>

      <div className="discover-list__filter-footer">
        <div className="discover-list__location-control">
          <button type="button" onClick={onUseLocation} disabled={isLocating}>
            {isLocating ? "Mencari lokasi…" : hasOrigin ? "Perbarui lokasi" : "Pakai lokasi saya"}
          </button>
          {hasOrigin && (
            <button type="button" className="discover-list__text-button" onClick={onClearLocation}>
              Hapus lokasi
            </button>
          )}
        </div>
        <p className="discover-list__sort-note" aria-live="polite">
          {hasOrigin ? "Urutan jarak dihitung dari lokasi perangkat." : "Pakai lokasi untuk mengurutkan Meja terdekat."}
        </p>
      </div>
      {locationMessage && <p className="discover-list__location-message" role="status">{locationMessage}</p>}
    </section>
  );
}

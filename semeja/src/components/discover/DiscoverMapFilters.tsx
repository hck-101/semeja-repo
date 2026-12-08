"use client";

import { RentangWaktu } from "@/contracts/enums";

type MinatOption = { id: string; nama: string };
type WaktuFilter = "sekarang" | "hari_ini" | "minggu_ini";
type Props = {
  waktu: WaktuFilter;
  minat: string[];
  minatOptions: MinatOption[];
  isLocating: boolean;
  onWaktuChange: (waktu: WaktuFilter) => void;
  onToggleMinat: (id: string) => void;
  onLocate?: () => void;
  locationActive?: boolean;
};

export function DiscoverMapFilters({
  waktu,
  minat,
  minatOptions,
  isLocating,
  onWaktuChange,
  onToggleMinat,
  onLocate,
  locationActive,
}: Props) {
  return (
    <div className="discover-map__filters">
      <label className="discover-map__filter-control">
        <span className="discover-map__sr-only">Waktu Meja</span>
        <select
          value={waktu}
          onChange={(event) => {
            const value = RentangWaktu.safeParse(event.target.value);
            if (value.success) onWaktuChange(value.data);
          }}
          className="discover-map__select"
          aria-label="Filter waktu Meja"
        >
          <option value="sekarang">Berlangsung sekarang</option>
          <option value="hari_ini">Hari ini</option>
          <option value="minggu_ini">Minggu ini</option>
        </select>
      </label>

      <details className="discover-map__interest-filter">
        <summary className="discover-map__filter-control discover-map__filter-summary">
          Minat{minat.length > 0 ? ` · ${minat.length}` : ""}
        </summary>
        <div className="discover-map__interest-menu">
          {minatOptions.length === 0 ? (
            <p>Daftar minat belum tersedia.</p>
          ) : (
            <fieldset>
              <legend>SARING BERDASARKAN MINAT</legend>
              {minatOptions.map((option) => (
                <label key={option.id} className="discover-map__interest-option">
                  <input
                    type="checkbox"
                    checked={minat.includes(option.id)}
                    disabled={minat.length >= 20 && !minat.includes(option.id)}
                    onChange={() => onToggleMinat(option.id)}
                  />
                  <span>{option.nama}</span>
                </label>
              ))}
              {minatOptions.length > 20 && <p className="discover-map__filter-hint">Pilih maksimal 20 minat.</p>}
            </fieldset>
          )}
        </div>
      </details>

      {onLocate && (
        <button
          type="button"
          onClick={onLocate}
          disabled={isLocating}
          aria-pressed={locationActive}
          className="discover-map__filter-control discover-map__locate"
        >
          {isLocating ? "Mencari lokasi…" : "Sekitar saya"}
        </button>
      )}
    </div>
  );
}

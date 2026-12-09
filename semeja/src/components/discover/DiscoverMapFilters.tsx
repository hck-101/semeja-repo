"use client";

import { MAKS_PANJANG_MINAT_TEKS } from "@/contracts/discover";
import { RentangWaktu } from "@/contracts/enums";

type WaktuFilter = "sekarang" | "hari_ini" | "minggu_ini";
type Props = {
  waktu: WaktuFilter;
  minat: string;
  isLocating: boolean;
  onWaktuChange: (waktu: WaktuFilter) => void;
  onMinatChange: (minat: string) => void;
  onLocate?: () => void;
  locationActive?: boolean;
};

export function DiscoverMapFilters({
  waktu,
  minat,
  isLocating,
  onWaktuChange,
  onMinatChange,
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

      <input
        type="search"
        aria-label="Cari minat atau topik"
        placeholder="Cari minat atau topik"
        autoComplete="off"
        maxLength={MAKS_PANJANG_MINAT_TEKS}
        value={minat}
        onChange={(event) => onMinatChange(event.target.value)}
        className="discover-map__filter-control discover-map__interest-input"
      />
    </div>
  );
}

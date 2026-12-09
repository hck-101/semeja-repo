"use client";

import { MAKS_PANJANG_DAERAH, MAKS_PANJANG_MINAT_TEKS } from "@/contracts/discover";

export type IsianPencarianMeja = { minatTeks: string; daerah: string };

export function PencarianMeja({ isian, onUbah, onCari }: {
  isian: IsianPencarianMeja;
  onUbah: (isian: IsianPencarianMeja) => void;
  onCari: () => void;
}) {
  return (
    <form className="discover-map__search-form" role="search" aria-label="Cari Meja" onSubmit={(event) => {
      event.preventDefault();
      onCari();
    }}>
      <label className="discover-map__search-field">
        Minat atau topik
        <input type="search" value={isian.minatTeks}
          onChange={(event) => onUbah({ ...isian, minatTeks: event.target.value })}
          maxLength={MAKS_PANJANG_MINAT_TEKS} placeholder="Contoh: kalkulus" autoComplete="off"
          className="discover-map__filter-control" />
      </label>
      <label className="discover-map__search-field">
        Cari daerah
        <input type="search" value={isian.daerah}
          onChange={(event) => onUbah({ ...isian, daerah: event.target.value })}
          maxLength={MAKS_PANJANG_DAERAH} placeholder="Contoh: Jakarta Selatan" autoComplete="off"
          className="discover-map__filter-control" />
      </label>
      <button type="submit" className="discover-map__filter-control discover-map__search-submit">Cari</button>
    </form>
  );
}

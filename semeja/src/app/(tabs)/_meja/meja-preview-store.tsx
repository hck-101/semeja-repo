"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { RakItemRingkas } from "@/contracts/grup";
import { daftarGrupContoh } from "../grup/_ui/group-data";
import { mejaContoh, mejaId, type MejaContoh } from "./meja-contoh";
import { mejaRiwayatContoh } from "./meja-riwayat-contoh";

const MejaPreviewContext = createContext<{
  semuaMeja: MejaContoh[];
  mejaTerbit: MejaContoh[];
  terbitkanMeja: (meja: MejaContoh) => void;
  ubahMeja: (id: string, ubah: (meja: MejaContoh) => MejaContoh) => void;
} | null>(null);

export function MejaPreviewProvider({ children }: { children: ReactNode }) {
  const [semuaMeja, setSemuaMeja] = useState<MejaContoh[]>(() => [
    ...mejaContoh.map(meja => {
      if (meja.detail.id !== mejaId.speaking) return meja;
      const grup = daftarGrupContoh.find(item => item.detail.id === meja.grup.id);
      const materi = grup?.rak.map(item => RakItemRingkas.parse(item)) ?? [];
      return { ...meja, detail: { ...meja.detail, materi } };
    }),
    ...mejaRiwayatContoh,
  ]);
  const mejaTerbit = useMemo(() => semuaMeja.filter((meja) => meja.detail.saya.isHost), [semuaMeja]);

  return (
    <MejaPreviewContext.Provider value={{
      semuaMeja, mejaTerbit,
      terbitkanMeja: (meja) => setSemuaMeja((current) => [meja, ...current]),
      ubahMeja: (id, ubah) => setSemuaMeja((current) => current.map((meja) => meja.detail.id === id ? ubah(meja) : meja)),
    }}>
      {children}
    </MejaPreviewContext.Provider>
  );
}

export function useMejaPreview() {
  const preview = useContext(MejaPreviewContext);
  if (!preview) throw new Error("MejaPreviewProvider is required");
  return preview;
}

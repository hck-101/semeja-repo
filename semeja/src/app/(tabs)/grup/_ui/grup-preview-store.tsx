"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { MejaDetail } from "@/contracts/meja";
import { akunContoh, anggotaContoh, daftarGrupContoh, keanggotaanPengunjung, type GrupPreviewData } from "./group-data";

const GrupPreviewContext = createContext<{
  groups: GrupPreviewData[];
  setGroups: Dispatch<SetStateAction<GrupPreviewData[]>>;
  diblokir: string[];
  toggleBlokir: (id: string) => void;
  gabungGrup: (id: string) => void;
} | null>(null);

export function GrupPreviewProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState(daftarGrupContoh);
  const [diblokir, setDiblokir] = useState<string[]>([]);

  function gabungGrup(id: string) {
    setGroups(current => current.map(group => {
      if (group.detail.id !== id || group.detail.saya.isAnggota) return group;
      const anggota = [...group.anggota, anggotaContoh(akunContoh)];
      return {
        ...group,
        anggota,
        detail: {
          ...group.detail,
          jumlahAnggota: anggota.length,
          saya: { ...keanggotaanPengunjung, peran: "anggota", isAnggota: true },
        },
      };
    }));
  }

  function toggleBlokir(id: string) {
    if (id !== akunContoh.id) {
      setDiblokir(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    }
  }

  return (
    <GrupPreviewContext.Provider value={{ groups, setGroups, diblokir, toggleBlokir, gabungGrup }}>
      {children}
    </GrupPreviewContext.Provider>
  );
}

export function useGrupPreview() {
  const preview = useContext(GrupPreviewContext);
  if (!preview) throw new Error("GrupPreviewProvider is required");
  return preview;
}

export function mejaDiblokir(meja: MejaDetail, diblokir: string[]) {
  return diblokir.includes(meja.host.id) || (meja.cohost && diblokir.includes(meja.cohost.id));
}

export function pembekuanSaya(group: GrupPreviewData | undefined, sekarang: number, cadangan?: string | null) {
  const sampai = group
    ? group.pembekuan.find(item => item.profil.id === akunContoh.id)?.sampai ?? group.detail.saya.dibekukanSampai
    : cadangan;
  return sampai && Date.parse(sampai) > sekarang ? sampai : null;
}

export const formatPembekuan = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta",
});

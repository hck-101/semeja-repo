"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { ProfilSaya, Topik } from "@/contracts/akun";
import { profilContoh, topikContoh, type SesiPreview } from "./preview-data";

type StudyPreview = {
  profil: ProfilSaya;
  setProfil: Dispatch<SetStateAction<ProfilSaya>>;
  topik: Topik[];
  setTopik: Dispatch<SetStateAction<Topik[]>>;
  topikAktif: Topik | null;
  pilihTopik: (id: string) => void;
  sesi: SesiPreview[];
  setSesi: Dispatch<SetStateAction<SesiPreview[]>>;
};

const StudyContext = createContext<StudyPreview | null>(null);

export function StudyPreviewProvider({ children }: { children: ReactNode }) {
  const [profil, setProfil] = useState(profilContoh);
  const [topik, setTopik] = useState(topikContoh);
  const [topikId, pilihTopik] = useState(topikContoh[0].id);
  const [sesi, setSesi] = useState<SesiPreview[]>([]);
  const topikAktif = topik.find(item => item.id === topikId) ?? topik[0] ?? null;

  return (
    <StudyContext.Provider value={{ profil, setProfil, topik, setTopik, topikAktif, pilihTopik, sesi, setSesi }}>
      {children}
    </StudyContext.Provider>
  );
}

export function useStudyPreview() {
  const preview = useContext(StudyContext);
  if (!preview) throw new Error("StudyPreviewProvider is required");
  return preview;
}

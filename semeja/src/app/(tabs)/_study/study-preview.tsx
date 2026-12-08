"use client";

import { createContext, useContext, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import type { ProfilSaya, Topik } from "@/contracts/akun";
import type { SesiPreview } from "./preview-data";

type StudyPreview = {
  profil: ProfilSaya;
  setProfil: Dispatch<SetStateAction<ProfilSaya>>;
  accessToken: string;
  topik: Topik[];
  setTopik: Dispatch<SetStateAction<Topik[]>>;
  topikAktif: Topik | null;
  pilihTopik: (id: string) => void;
  sesi: SesiPreview[];
  setSesi: Dispatch<SetStateAction<SesiPreview[]>>;
};

const StudyContext = createContext<StudyPreview | null>(null);

export function StudyPreviewProvider({ children, profilAwal, topikAwal, accessToken }: {
  children: ReactNode; profilAwal: ProfilSaya; topikAwal: Topik[]; accessToken: string;
}) {
  const [profil, setProfil] = useState(profilAwal);
  const [topik, setTopik] = useState(topikAwal);
  const [topikId, pilihTopik] = useState(topikAwal[0]?.id ?? "");
  const [sesi, setSesi] = useState<SesiPreview[]>([]);
  const topikAktif = topik.find(item => item.id === topikId) ?? topik[0] ?? null;

  return (
    <StudyContext.Provider value={{ profil, setProfil, accessToken, topik, setTopik, topikAktif, pilihTopik, sesi, setSesi }}>
      {children}
    </StudyContext.Provider>
  );
}

export function useStudyPreview() {
  const preview = useContext(StudyContext);
  if (!preview) throw new Error("StudyPreviewProvider is required");
  return preview;
}

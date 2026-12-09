"use client";

import { useState } from "react";
import { DaftarMeja } from "./DaftarMeja";
import { PetaMeja } from "./PetaMeja";
import { useFilterPenemuan } from "./useFilterPenemuan";
import "./discover-map.css";

type Tampilan = "peta" | "daftar";

/** Filter tetap sama saat berpindah antara Peta dan Daftar. */
export function PenemuanMeja({ accessToken }: { accessToken: string }) {
  const [tampilan, setTampilan] = useState<Tampilan>("peta");
  const filter = useFilterPenemuan();

  if (tampilan === "daftar") {
    return <DaftarMeja accessToken={accessToken} filter={filter} onViewChange={setTampilan} />;
  }
  return <PetaMeja accessToken={accessToken} filter={filter} onViewChange={setTampilan} />;
}

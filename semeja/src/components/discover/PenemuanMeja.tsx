"use client";

import { useState } from "react";
import { useDaftarMinat } from "@/lib/akun-client";
import { DaftarMeja } from "./DaftarMeja";
import { PetaMeja } from "./PetaMeja";
import { useFilterPenemuan } from "./useFilterPenemuan";
import "./discover-map.css";

type Tampilan = "peta" | "daftar";

/** Filter dan daftar minat dipegang di sini supaya tetap sama saat berpindah antara Peta dan Daftar. */
export function PenemuanMeja({ accessToken }: { accessToken: string }) {
  const [tampilan, setTampilan] = useState<Tampilan>("peta");
  const filter = useFilterPenemuan();
  const minat = useDaftarMinat();

  if (tampilan === "daftar") {
    return <DaftarMeja accessToken={accessToken} filter={filter} minat={minat} onViewChange={setTampilan} />;
  }
  return <PetaMeja accessToken={accessToken} filter={filter} minat={minat} onViewChange={setTampilan} />;
}

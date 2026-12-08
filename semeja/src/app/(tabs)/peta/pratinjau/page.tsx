import type { Metadata } from "next";
import { PetaPreview } from "../peta-preview";

export const metadata: Metadata = { title: "Pratinjau peta" };

/** Pratinjau tampilan dengan data contoh. Halaman /peta memakai data sungguhan dari API. */
export default function PratinjauPetaPage() {
  return <PetaPreview />;
}

import type { Metadata } from "next";
import { PetaClient } from "./peta-client";

export const metadata: Metadata = { title: "Peta" };

export default function PetaPage() {
  return <PetaClient />;
}

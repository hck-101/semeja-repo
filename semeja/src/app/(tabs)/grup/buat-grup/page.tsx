import type { Metadata } from "next";
import { BuatGrupClient } from "./buat-grup-client";

export const metadata: Metadata = { title: "Buat Grup" };

export default function BuatGrupPage() {
  return <BuatGrupClient />;
}

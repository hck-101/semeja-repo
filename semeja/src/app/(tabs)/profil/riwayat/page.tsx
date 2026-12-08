import type { Metadata } from "next";
import { RiwayatMejaPreview } from "../../_meja/riwayat-meja-preview";

export const metadata: Metadata = { title: "Riwayat Meja" };

export default function RiwayatPage() {
  return <RiwayatMejaPreview />;
}

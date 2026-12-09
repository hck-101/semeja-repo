import type { Metadata } from "next";
import { RiwayatMejaLive } from "../../_meja/riwayat-meja";

export const metadata: Metadata = { title: "Riwayat Meja" };
export const instant = false;

export default function RiwayatPage() {
  return <RiwayatMejaLive />;
}

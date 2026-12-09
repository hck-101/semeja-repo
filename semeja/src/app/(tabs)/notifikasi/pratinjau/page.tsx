import type { Metadata } from "next";
import { NotifikasiPreview } from "../../_notifikasi/notifikasi-preview";

export const metadata: Metadata = { title: "Pratinjau notifikasi" };

/** Pratinjau tampilan dengan data contoh. Halaman /notifikasi memakai data sungguhan dari API. */
export default function PratinjauNotifikasiPage() {
  return <NotifikasiPreview />;
}

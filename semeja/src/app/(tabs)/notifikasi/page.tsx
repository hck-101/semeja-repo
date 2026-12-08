import type { Metadata } from "next";
import { NotifikasiPreview } from "../_notifikasi/notifikasi-preview";

export const metadata: Metadata = { title: "Notifikasi" };

export default function NotifikasiPage() {
  return <NotifikasiPreview />;
}

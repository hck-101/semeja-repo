import type { Metadata } from "next";
import { NotifikasiPageClient } from "@/components/notifikasi/NotifikasiPageClient";

export const metadata: Metadata = { title: "Notifikasi" };

export default function NotifikasiPage() {
  return <NotifikasiPageClient />;
}

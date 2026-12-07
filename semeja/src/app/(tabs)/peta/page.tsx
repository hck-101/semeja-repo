import type { Metadata } from "next";
import "@/components/discover/discover-list.css";
import { DiscoverPageClient } from "@/components/discover/DiscoverPageClient";

export const metadata: Metadata = { title: "Temukan Meja" };

export default function PetaPage() {
  return <DiscoverPageClient />;
}

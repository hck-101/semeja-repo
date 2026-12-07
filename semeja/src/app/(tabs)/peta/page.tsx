import type { Metadata } from "next";
import { DiscoverPageClient } from "@/components/discover/DiscoverPageClient";

export const metadata: Metadata = { title: "Peta" };

export default function PetaPage() {
  return <DiscoverPageClient />;
}

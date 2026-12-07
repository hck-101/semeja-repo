import type { Metadata } from "next";
import { Suspense } from "react";
import { DiscoverPageClient } from "@/components/discover/DiscoverPageClient";
import { DiscoverSkeleton } from "@/components/discover/DiscoverSkeleton";
import type { TampilanJelajah } from "@/components/discover/DiscoverViewSwitch";

export const metadata: Metadata = { title: "Peta" };

type SearchParams = PageProps<"/peta">["searchParams"];

async function DiscoverContent({ searchParams }: { searchParams: SearchParams }) {
  const { tampilan } = await searchParams;
  const pilihan: TampilanJelajah = tampilan === "daftar" ? "daftar" : "peta";
  return <DiscoverPageClient tampilan={pilihan} />;
}

// searchParams dibaca di dalam Suspense supaya kerangka halaman tetap bisa diprerender (cacheComponents).
export default function PetaPage({ searchParams }: PageProps<"/peta">) {
  return (
    <Suspense fallback={<DiscoverSkeleton tampilan="peta" />}>
      <DiscoverContent searchParams={searchParams} />
    </Suspense>
  );
}

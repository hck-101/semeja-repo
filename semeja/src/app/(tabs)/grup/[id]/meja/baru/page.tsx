import type { Metadata } from "next";
import { Suspense } from "react";
import { BukaMejaClient } from "./buka-meja-client";

export const metadata: Metadata = { title: "Buka Meja" };

async function BukaMeja({ params }: PageProps<"/grup/[id]/meja/baru">) {
  const { id } = await params;
  return <div data-aksen="grup"><BukaMejaClient key={id} grupId={id} /></div>;
}

// params dibaca di dalam Suspense supaya halaman tetap bisa di-prerender sebagian (cacheComponents)
export default function BukaMejaPage(props: PageProps<"/grup/[id]/meja/baru">) {
  return <Suspense fallback={<p role="status">Memuat Grup…</p>}><BukaMeja {...props} /></Suspense>;
}

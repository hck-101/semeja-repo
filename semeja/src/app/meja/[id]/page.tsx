// Halaman Detail Meja: /meja/:id (dibuka dari peta, daftar, halaman Grup, dan setelah Buka Meja)
import type { Metadata } from "next";
import { Suspense } from "react";
import { LayarPesan } from "@/components/ui";
import { DetailMeja } from "./detail-meja";

export const metadata: Metadata = { title: "Detail Meja · Semeja" };

// useParams di rute dinamis wajib di dalam Suspense karena cacheComponents aktif
export default function HalamanDetailMeja() {
  return (
    <Suspense fallback={<LayarPesan judul="Detail Meja" menu="peta" pesan="Memuat Meja…" />}>
      <DetailMeja />
    </Suspense>
  );
}

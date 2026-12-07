// Halaman Buka Meja (US-07): /grup/:id/meja/baru
import type { Metadata } from "next";
import { Suspense } from "react";
import { FormBukaMeja } from "./form-buka-meja";
import { LayarMemuat } from "./layar-memuat";

export const metadata: Metadata = { title: "Buka Meja · Semeja" };

// useParams di rute dinamis wajib di dalam Suspense karena cacheComponents aktif
export default function HalamanBukaMeja() {
  return (
    <Suspense fallback={<LayarMemuat />}>
      <FormBukaMeja />
    </Suspense>
  );
}

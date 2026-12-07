import type { Metadata } from "next";

export const metadata: Metadata = { title: "Peta" };

export default function PetaPage() {
  return (
    <>
      <h1 className="page-title">Peta</h1>
      <p className="empty-panel">Peta Meja belum tersedia.</p>
    </>
  );
}

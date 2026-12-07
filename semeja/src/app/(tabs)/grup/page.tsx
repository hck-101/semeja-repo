import type { Metadata } from "next";

export const metadata: Metadata = { title: "Grup" };

export default function GrupPage() {
  return (
    <>
      <h1 className="page-title">Grup</h1>
      <p className="empty-panel">Daftar Grup belum tersedia.</p>
    </>
  );
}

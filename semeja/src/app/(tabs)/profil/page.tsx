import type { Metadata } from "next";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilPage() {
  return (
    <>
      <h1 className="page-title">Profil</h1>
      <p className="empty-panel">Profil dan statistik belajar belum tersedia.</p>
    </>
  );
}

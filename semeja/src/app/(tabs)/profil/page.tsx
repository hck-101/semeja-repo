import type { Metadata } from "next";
import { ProfilPreview } from "../_study/profile-preview";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilPage() {
  return <ProfilPreview />;
}

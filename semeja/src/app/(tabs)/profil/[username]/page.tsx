import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { profilPublikContoh } from "../../grup/_ui/group-data";
import { ProfilPublikPreview } from "./profil-publik-preview";

export const metadata: Metadata = { title: "Profil publik" };

export function generateStaticParams() {
  return profilPublikContoh.map(({ username }) => ({ username }));
}

export default async function ProfilPublikPage({ params }: PageProps<"/profil/[username]">) {
  const { username } = await params;
  const profil = profilPublikContoh.find(item => item.username === username);
  if (!profil) notFound();

  return <ProfilPublikPreview profil={profil} />;
}

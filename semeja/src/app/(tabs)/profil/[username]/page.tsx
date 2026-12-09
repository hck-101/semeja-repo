import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilPublikPreview } from "./profil-publik-preview";

export const metadata: Metadata = { title: "Profil publik" };

async function ProfilPublik({ params }: PageProps<"/profil/[username]">) {
  const { username } = await params;
  return <ProfilPublikPreview key={username} username={username} />;
}

export default function ProfilPublikPage(props: PageProps<"/profil/[username]">) {
  return <Suspense fallback={<p role="status">Memuat profil…</p>}><ProfilPublik {...props} /></Suspense>;
}

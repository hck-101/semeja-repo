import { notFound } from "next/navigation";
import { Id } from "@/contracts/common";
import { mejaContoh } from "../../_meja/meja-contoh";
import { mejaRiwayatContoh } from "../../_meja/meja-riwayat-contoh";
import { MejaPreview, MejaTerbitPreview } from "./meja-preview";

export function generateStaticParams() {
  return [...mejaContoh, ...mejaRiwayatContoh].map(({ detail }) => ({ id: detail.id }));
}

export default async function MejaPage({ params }: PageProps<"/meja/[id]">) {
  const { id } = await params;
  const contoh = [...mejaContoh, ...mejaRiwayatContoh].find(({ detail }) => detail.id === id);
  if (contoh) return <MejaPreview key={id} meja={contoh.detail} bisaCheckin={contoh.hariIni} />;
  if (!Id.safeParse(id).success) notFound();

  return <MejaTerbitPreview id={id} />;
}

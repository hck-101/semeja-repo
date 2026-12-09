import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Id } from "@/contracts/common";
import { mejaContoh } from "../../../_meja/meja-contoh";
import { mejaRiwayatContoh } from "../../../_meja/meja-riwayat-contoh";
import { MejaReviewPreview } from "../../../_meja/meja-review-preview";

export const metadata: Metadata = { title: "Ulasan Meja" };
export const instant = false;

export function generateStaticParams() {
  return [...mejaContoh, ...mejaRiwayatContoh].map(({ detail }) => ({ id: detail.id }));
}

export default async function ReviewPage({ params }: PageProps<"/meja/[id]/review">) {
  const { id } = await params;
  if (!Id.safeParse(id).success) notFound();
  return <MejaReviewPreview key={id} id={id} />;
}

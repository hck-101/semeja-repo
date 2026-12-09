import type { Metadata } from "next";
import { GrupPreview } from "./_ui/group-preview";

export const metadata: Metadata = { title: "Grup" };

export default function GrupPage() {
  return <div data-aksen="grup"><GrupPreview /></div>;
}

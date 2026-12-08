import type { Metadata } from "next";
import { TopikPreview } from "../_study/topics-preview";

export const metadata: Metadata = { title: "Topik belajar" };

export default function TopikPage() {
  return <TopikPreview />;
}

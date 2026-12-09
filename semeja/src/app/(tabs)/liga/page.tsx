import type { Metadata } from "next";
import { LigaLive } from "./liga-live";

export const metadata: Metadata = { title: "Liga Mingguan" };
export const instant = false;

export default function LigaPage() {
  return <LigaLive />;
}

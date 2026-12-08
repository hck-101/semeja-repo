"use client";

import { PenemuanMeja } from "@/components/discover/PenemuanMeja";
import { useStudyPreview } from "../_study/study-preview";

/** Token login dipegang AkunGate lewat context, jadi halaman peta tetap server component. */
export function PetaClient() {
  const { accessToken } = useStudyPreview();
  return <PenemuanMeja accessToken={accessToken} />;
}

"use client";

import { useRouter } from "next/navigation";
import { GrupDetail } from "@/contracts/grup";
import { requestMeja } from "@/lib/meja-client";
import { useStudyPreview } from "../../_study/study-preview";
import { FormGrup } from "../_ui/form-grup";

export function BuatGrupClient() {
  const router = useRouter();
  const { accessToken } = useStudyPreview();

  return <FormGrup onBack={() => router.replace("/grup")} onSave={async input => {
    const grup = await requestMeja("/api/groups", GrupDetail, { token: accessToken, method: "POST", body: input });
    router.replace(`/grup?grup=${grup.id}&dibuat=1`);
  }} />;
}

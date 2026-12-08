"use client";

import { useState } from "react";
import type { BukaJawabanRespons } from "@/contracts/bedah-diskusi";
import { bukaJawaban } from "./bedah-diskusi-api";

// itemId ikut disimpan supaya error soal sebelumnya tidak muncul saat Host sudah pindah ke soal lain.
type StatusBuka =
  | { tahap: "diam" }
  | { tahap: "membuka"; itemId: string }
  | { tahap: "gagal"; itemId: string; pesan: string };

export function useBukaJawaban({
  segmenId,
  accessToken,
  onDibuka,
}: {
  segmenId: string;
  accessToken: string;
  onDibuka: (item: BukaJawabanRespons) => void;
}) {
  const [status, setStatus] = useState<StatusBuka>({ tahap: "diam" });

  async function buka(itemId: string) {
    if (status.tahap === "membuka") return;
    setStatus({ tahap: "membuka", itemId });
    try {
      onDibuka(await bukaJawaban(segmenId, itemId, accessToken));
      setStatus({ tahap: "diam" });
    } catch (error) {
      setStatus({
        tahap: "gagal",
        itemId,
        pesan: error instanceof Error ? error.message : "Jawaban gagal dibuka. Coba lagi.",
      });
    }
  }

  return {
    buka,
    membuka: (itemId: string) => status.tahap === "membuka" && status.itemId === itemId,
    pesanGagal: (itemId: string) => (status.tahap === "gagal" && status.itemId === itemId ? status.pesan : null),
  };
}

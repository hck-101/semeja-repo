"use client";

import { useSyncExternalStore } from "react";

function relativeActivityTime(value: string): string {
  const minutes = Math.max(1, Math.floor((Date.now() - Date.parse(value)) / 60_000));
  if (minutes < 60) return `aktif ${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `aktif ${hours} jam lalu`;
  return `aktif ${Math.floor(hours / 24)} hari lalu`;
}

export function ActiveSince({ at }: { at: string }) {
  const label = useSyncExternalStore(
    subscribeToClock,
    () => relativeActivityTime(at),
    () => null,
  );

  return label ? <span>{label}</span> : null;
}

function subscribeToClock(onChange: () => void): () => void {
  const interval = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(interval);
}

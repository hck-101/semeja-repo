"use client";

import { useSyncExternalStore } from "react";

function subscribeJam(notify: () => void) {
  const timer = window.setInterval(notify, 250);
  return () => window.clearInterval(timer);
}

const detikSekarang = () => Math.floor(Date.now() / 1000) * 1000;
const tanpaJam = () => 0;

export function useWaktuMeja() {
  return useSyncExternalStore(subscribeJam, detikSekarang, tanpaJam);
}

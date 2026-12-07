"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type SesiState =
  | { state: "loading" }
  | { state: "anonymous" }
  | { state: "error" }
  | { state: "ready"; accessToken: string };

function dariSesi(session: Session | null): SesiState {
  return session ? { state: "ready", accessToken: session.access_token } : { state: "anonymous" };
}

/** Token login terbaru; ikut berganti saat token di-refresh atau pengguna keluar. */
export function useAccessToken(): SesiState {
  const [sesi, setSesi] = useState<SesiState>({ state: "loading" });

  useEffect(() => {
    let mounted = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) setSesi(dariSesi(session));
    });

    supabase.auth.getSession()
      .then(({ data, error }) => {
        if (!mounted) return;
        setSesi(error ? { state: "error" } : dariSesi(data.session));
      })
      .catch(() => {
        if (mounted) setSesi({ state: "error" });
      });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return sesi;
}

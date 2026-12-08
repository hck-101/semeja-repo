"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";

const SesiAkunContext = createContext<Session | null | undefined>(undefined);

export function SesiAkunProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);

  useEffect(() => {
    const result = supabase?.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => result?.data.subscription.unsubscribe();
  }, []);

  return <SesiAkunContext.Provider value={session}>{children}</SesiAkunContext.Provider>;
}

export function useSesiAkun() {
  return useContext(SesiAkunContext);
}

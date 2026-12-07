"use client";

import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { ApiError } from "@/contracts/common";
import { Minat } from "@/contracts/akun";
import { supabase } from "@/lib/supabase";
import { DiscoverListClient } from "./DiscoverListClient";

type PageState =
  | { state: "loading" }
  | { state: "anonymous" }
  | { state: "error"; message: string }
  | { state: "ready"; accessToken: string; minat: Minat[] };

async function fetchInterests(accessToken: string): Promise<Minat[]> {
  let response: Response;
  try {
    response = await fetch("/api/discover/interests", {
      headers: { authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new Error("Pilihan minat belajar tidak dapat dimuat. Periksa koneksi dan coba lagi.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsedError = ApiError.safeParse(payload);
    throw new Error(parsedError.success ? parsedError.data.error.message : "Pilihan minat belajar gagal dimuat.");
  }

  const data = typeof payload === "object" && payload !== null && "data" in payload ? payload.data : null;
  const parsed = Minat.array().safeParse(data);
  if (!parsed.success) throw new Error("Data minat belajar tidak sesuai format. Muat ulang halaman.");
  return parsed.data;
}

export function DiscoverPageClient() {
  const [page, setPage] = useState<PageState>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let mounted = true;
    let generation = 0;

    async function load(session: Session | null) {
      const request = ++generation;
      if (!session) {
        setPage({ state: "anonymous" });
        return;
      }

      setPage({ state: "loading" });
      try {
        const minat = await fetchInterests(session.access_token);
        if (!mounted || request !== generation) return;
        setPage({ state: "ready", accessToken: session.access_token, minat });
      } catch (error) {
        if (!mounted || request !== generation) return;
        setPage({
          state: "error",
          message: error instanceof Error ? error.message : "Data penemuan gagal dimuat. Coba lagi.",
        });
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      void load(session);
    });

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      if (error) {
        setPage({ state: "error", message: "Sesi login tidak dapat diperiksa. Coba lagi." });
        return;
      }
      void load(data.session);
    }).catch(() => {
      if (mounted) setPage({ state: "error", message: "Sesi login tidak dapat diperiksa. Coba lagi." });
    });

    return () => {
      mounted = false;
      generation += 1;
      authListener.subscription.unsubscribe();
    };
  }, [attempt]);

  if (page.state === "loading") {
    return (
      <div className="discover-list discover-list__initial-loading" role="status" aria-label="Memuat penemuan Meja">
        <p className="discover-list__eyebrow">PENEMUAN / DAFTAR</p>
        <h1 className="page-title">Temukan Meja</h1>
        <div className="discover-list__filter-skeleton"><span /><span /><span /></div>
        <div className="discover-list__skeleton"><span /><span /><span /></div>
      </div>
    );
  }

  if (page.state === "anonymous") {
    return <p className="empty-panel" role="status">Masuk ke akun Semeja untuk melihat Meja di sekitarmu.</p>;
  }

  if (page.state === "error") {
    return (
      <div className="empty-panel discover-list__page-error" role="alert">
        <p>{page.message}</p>
        <button type="button" onClick={() => setAttempt((current) => current + 1)}>Coba lagi</button>
      </div>
    );
  }

  return <DiscoverListClient accessToken={page.accessToken} minat={page.minat} />;
}

"use client";

import { useEffect, useState } from "react";
import { z } from "zod";
import { Minat } from "@/contracts/akun";
import { supabase } from "@/lib/supabase";
import { DiscoverMap } from "./DiscoverMap";

const MinatOptions = z.array(Minat);
type MinatOption = z.infer<typeof Minat>;
type AuthSession = { access_token: string };
type PageState =
  | { status: "loading" }
  | { status: "anonymous" }
  | { status: "error"; message: string }
  | { status: "ready"; accessToken: string; minatOptions: MinatOption[] };

export function DiscoverPageClient() {
  const [pageState, setPageState] = useState<PageState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    async function load(session: AuthSession | null) {
      const thisRequest = ++requestId;
      if (!active) return;
      if (!session) {
        setPageState({ status: "anonymous" });
        return;
      }

      setPageState({ status: "loading" });
      const { data, error } = await supabase.from("minat").select("id,nama").order("nama");
      if (!active || thisRequest !== requestId) return;
      if (error) {
        setPageState({ status: "error", message: "Daftar minat gagal dimuat. Periksa koneksi lalu coba lagi." });
        return;
      }
      const parsed = MinatOptions.safeParse(data);
      if (!parsed.success) {
        setPageState({ status: "error", message: "Format daftar minat belum dapat dibaca." });
        return;
      }
      setPageState({ status: "ready", accessToken: session.access_token, minatOptions: parsed.data });
    }

    const { data: authListener } = supabase.auth.onAuthStateChange((_event: string, session: AuthSession | null) => {
      void load(session);
    });
    void supabase.auth.getSession().then((result: { data: { session: AuthSession | null }; error: unknown }) => {
      if (!active) return;
      if (result.error) {
        setPageState({ status: "error", message: "Sesi login gagal dibaca. Muat ulang untuk mencoba lagi." });
        return;
      }
      void load(result.data.session);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [attempt]);

  if (pageState.status === "ready") {
    return <DiscoverMap accessToken={pageState.accessToken} minatOptions={pageState.minatOptions} />;
  }

  if (pageState.status === "loading") {
    return <p className="empty-panel" role="status">Memuat sesi dan pilihan minat…</p>;
  }

  const message = pageState.status === "anonymous"
    ? "Sesi login tidak ditemukan. Masuk kembali untuk membuka Peta dan Daftar Meja."
    : pageState.message;

  return (
    <div className="empty-panel" role={pageState.status === "error" ? "alert" : "status"}>
      <p>{message}</p>
      <button type="button" onClick={() => setAttempt((value) => value + 1)}>Coba lagi</button>
    </div>
  );
}

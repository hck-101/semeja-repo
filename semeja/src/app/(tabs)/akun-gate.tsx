"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { z } from "zod";
import { ProfilSaya, Topik } from "@/contracts/akun";
import { AkunApiError, pesanKonfigurasiAkun, requestAkun } from "@/lib/akun-client";
import { supabase } from "@/lib/supabase";
import { useSesiAkun } from "../akun-session";
import { StudyPreviewProvider } from "./_study/study-preview";
import styles from "./_study/study.module.css";

type StatusAkun = { id: string; data?: { profil: ProfilSaya; topik: Topik[] }; gagal?: boolean };

export function AkunGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const session = useSesiAkun();
  const id = session?.user.id;
  const token = session?.access_token;
  const [akun, setAkun] = useState<StatusAkun | null>(null);
  const [ulangan, setUlangan] = useState(0);

  useEffect(() => {
    if (!supabase || session === undefined || session) return;
    const tujuan = window.location.pathname + window.location.search + window.location.hash;
    router.replace(`/masuk?next=${encodeURIComponent(tujuan)}`);
  }, [router, session]);

  useEffect(() => {
    if (!id || !token) return;
    const controller = new AbortController();
    const opsi = { token, signal: controller.signal };
    Promise.all([
      requestAkun("/api/me", ProfilSaya, opsi),
      requestAkun("/api/topics", z.array(Topik), opsi),
    ])
      .then(([profil, topik]) => {
        if (!controller.signal.aborted) setAkun({ id, data: { profil, topik } });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const tujuan = window.location.pathname + window.location.search + window.location.hash;
        if (error instanceof AkunApiError && error.code === "PROFILE_INCOMPLETE") {
          setAkun(null);
          router.replace(`/daftar?next=${encodeURIComponent(tujuan)}`);
        } else if (error instanceof AkunApiError && error.code === "UNAUTHENTICATED") {
          setAkun(null);
          router.replace(`/masuk?next=${encodeURIComponent(tujuan)}`);
        } else {
          setAkun((current) => current?.id === id && current.data ? current : { id, gagal: true });
        }
      });
    return () => controller.abort();
  }, [id, token, router, ulangan]);

  if (session && akun?.id === id && akun?.data) {
    return (
      <StudyPreviewProvider key={id} profilAwal={akun.data.profil} topikAwal={akun.data.topik} accessToken={session.access_token}>
        {children}
      </StudyPreviewProvider>
    );
  }

  return (
    <main className={`app-main ${styles.narrow}`}>
      {!supabase ? <p role="alert" className="retro-panel">{pesanKonfigurasiAkun}</p>
        : akun?.id === id && akun?.gagal ? (
          <div className={styles.actions}>
            <p role="alert">Profil gagal dimuat.</p>
            <button type="button" className={styles.secondary} onClick={() => {
              setAkun(null);
              setUlangan((value) => value + 1);
            }}>Coba lagi</button>
          </div>
        ) : <p role="status">{session === null ? "Membuka halaman masuk…" : "Memuat akun…"}</p>}
    </main>
  );
}

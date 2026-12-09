"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { z } from "zod";
import { ProfilPublik } from "@/contracts/akun";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import { BlokirAkunLive } from "../../grup/_ui/moderasi-live";
import { useStudyPreview } from "../../_study/study-preview";
import styles from "../../_study/study.module.css";

export function ProfilPublikPreview({ username }: { username: string }) {
  const { profil: saya, accessToken } = useStudyPreview();
  const [state, setState] = useState<{ profil?: z.infer<typeof ProfilPublik>; tidakTersedia?: boolean; gagal?: boolean }>({});
  const [ulangan, setUlangan] = useState(0);
  const [diblokir, setDiblokir] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    requestAkun(`/api/users/${encodeURIComponent(username)}`, ProfilPublik, { token: accessToken, signal: controller.signal })
      .then((profil) => { if (!controller.signal.aborted) setState({ profil }); })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const tidakTersedia = error instanceof AkunApiError && ["NOT_FOUND", "BLOCKED"].includes(error.code);
        setState(tidakTersedia ? { tidakTersedia } : { gagal: true });
      });
    return () => controller.abort();
  }, [accessToken, username, ulangan]);

  const { profil, tidakTersedia, gagal } = state;
  if (!profil) return (
    <div className={styles.narrow}>
      {tidakTersedia ? <h1 className="page-title">Profil tidak tersedia</h1> : (
        gagal ? (
          <>
            <p role="alert">Profil gagal dimuat.</p>
            <button type="button" className={styles.secondary} onClick={() => {
              setState({});
              setUlangan((value) => value + 1);
            }}>Coba lagi</button>
          </>
        ) : <p role="status">Memuat profil…</p>
      )}
    </div>
  );
  if (diblokir) {
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">Profil tidak tersedia</h1>
        <Link className={styles.secondary} href="/profil#akun-diblokir">Kelola akun diblokir</Link>
      </div>
    );
  }

  return (
    <div className={styles.narrow}>
      <h1 className="page-title">Profil publik</h1>
      <section className="retro-panel" aria-labelledby="public-profile-title">
        <h2 className="panel-title" id="public-profile-title">Profil anggota</h2>
        <div className={styles.publicProfile}>
          <div className={styles.publicIdentity}>
            <span className={styles.avatar} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
            <div>
              <h3>{profil.nama}</h3>
              <p>@{profil.username}</p>
              {profil.pendidikan && <p>{profil.pendidikan}</p>}
            </div>
          </div>
          {profil.bio && <p>{profil.bio}</p>}
          {profil.minat.length > 0 && (
            <ul className={styles.interestList} aria-label="Minat belajar">
              {profil.minat.map(item => <li key={item.id}>{item.nama}</li>)}
            </ul>
          )}
          {saya.id !== profil.id && <div><BlokirAkunLive profil={profil} onDiblokir={() => setDiblokir(true)} /></div>}
        </div>
      </section>
      <div className={styles.actions}>
        <TombolNavigasi href="/grup">Kembali ke Grup</TombolNavigasi>
      </div>
    </div>
  );
}

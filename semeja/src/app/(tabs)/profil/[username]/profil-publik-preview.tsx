"use client";

import Link from "next/link";
import type { z } from "zod";
import type { ProfilPublik } from "@/contracts/akun";
import { BlokirAkun } from "../../grup/_ui/moderasi-actions";
import { useGrupPreview } from "../../grup/_ui/grup-preview-store";
import styles from "../../_study/study.module.css";

export function ProfilPublikPreview({ profil }: { profil: z.infer<typeof ProfilPublik> }) {
  const { diblokir } = useGrupPreview();
  if (diblokir.includes(profil.id)) {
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
          <div><BlokirAkun profil={profil} /></div>
        </div>
      </section>
      <div className={styles.actions}>
        <Link className={styles.secondary} href="/grup">Kembali ke Grup</Link>
      </div>
    </div>
  );
}

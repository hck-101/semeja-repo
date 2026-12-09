"use client";

import { useState } from "react";
import type { ProfilRingkas } from "@/contracts/akun";
import type { MejaDetail } from "@/contracts/meja";
import { formatJamMeja as jam } from "../../_meja/jadwal-meja";
import styles from "./meja.module.css";

type Props = { meja: MejaDetail; onKeluarkan: (profilId: string) => Promise<string | null> };

// Daftar peserta untuk sesama peserta dan Host; hanya Host yang bisa mengeluarkan selama Meja belum berakhir
export function PesertaLive({ meja, onKeluarkan }: Props) {
  const [pilih, setPilih] = useState<string | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const [status, setStatus] = useState<{ pesan: string; gagal: boolean } | null>(null);
  if (!meja.peserta) return null;
  const bolehKeluarkan = meja.saya.isHost && meja.status !== "selesai" && meja.status !== "dibatalkan";

  async function keluarkan(profil: ProfilRingkas) {
    setMengirim(true);
    const gagal = await onKeluarkan(profil.id);
    setMengirim(false);
    setPilih(null);
    setStatus(gagal ? { pesan: gagal, gagal: true } : { pesan: `${profil.nama} dikeluarkan dari Meja.`, gagal: false });
  }

  return (
    <section className="retro-panel" aria-labelledby="judul-peserta">
      <h2 id="judul-peserta" className="panel-title">Peserta ({meja.peserta.length})</h2>
      <div className={styles.panelBody}>
        {status && <p className={status.gagal ? undefined : styles.feedback} role={status.gagal ? "alert" : "status"}>{status.pesan}</p>}
        {meja.peserta.length === 0 ? <p>Belum ada peserta yang bergabung.</p> : (
          <ul className={styles.pesertaList}>
            {meja.peserta.map(({ profil, checkinAt, pulangAt }) => (
              <li key={profil.id}>
                <div>
                  <strong>{profil.nama}{profil.id === meja.host.id ? " · pemandu" : profil.id === meja.cohost?.id ? " · pendamping pemandu" : ""}</strong>
                  <small>@{profil.username} · {pulangAt ? "Sudah pulang" : checkinAt ? `Hadir ${jam.format(new Date(checkinAt))} WIB` : "Bergabung"}</small>
                </div>
                {bolehKeluarkan && profil.id !== meja.host.id && (pilih === profil.id ? (
                  <div className={styles.actions}>
                    <button type="button" className={styles.danger} disabled={mengirim} onClick={() => void keluarkan(profil)}>
                      {mengirim ? "Memproses…" : `Ya, keluarkan ${profil.nama}`}
                    </button>
                    <button type="button" className={styles.secondary} disabled={mengirim} onClick={() => setPilih(null)}>Batal</button>
                  </div>
                ) : (
                  <button type="button" className={styles.inline} aria-label={`Keluarkan ${profil.nama}`} onClick={() => { setStatus(null); setPilih(profil.id); }}>Keluarkan</button>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

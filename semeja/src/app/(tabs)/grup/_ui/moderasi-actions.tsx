"use client";

import { useState, type FormEvent } from "react";
import type { ProfilRingkas } from "@/contracts/akun";
import { LaporanBody, type LaporanUntukOwner } from "@/contracts/moderasi";
import { akunContoh } from "./group-data";
import { useGrupPreview } from "./grup-preview-store";
import styles from "./group.module.css";

type Target = Pick<LaporanUntukOwner, "targetJenis" | "targetId" | "targetLabel" | "penanggungJawab">;

export const labelAlasan: Record<LaporanUntukOwner["alasan"], string> = {
  pelecehan: "Pelecehan",
  spam: "Spam",
  konten_tidak_pantas: "Konten tidak pantas",
  akun_palsu: "Akun palsu",
  keamanan: "Keamanan",
  lainnya: "Lainnya",
};

export function LaporkanTarget({ grupId, target }: { grupId: string; target: Target }) {
  const { groups, setGroups } = useGrupPreview();
  const [terbuka, setTerbuka] = useState(false);
  const keyCocok = (item: LaporanUntukOwner) => item.targetJenis === target.targetJenis
    && item.targetId === target.targetId && item.pelapor.id === akunContoh.id && item.status !== "selesai";
  const grup = groups.find(item => item.detail.id === grupId);
  if (!grup?.detail.saya.isAnggota || target.penanggungJawab.id === akunContoh.id) return null;
  if (target.targetJenis === "user" && target.targetId === grup.detail.owner.id) return null;

  function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const laporan = LaporanBody.safeParse({
      grupId,
      targetJenis: target.targetJenis,
      targetId: target.targetId,
      alasan: data.get("alasan"),
      detail: String(data.get("detail") ?? "").trim(),
    });
    if (!laporan.success) return;

    const entri: LaporanUntukOwner = {
      ...target,
      id: crypto.randomUUID(),
      pelapor: akunContoh,
      alasan: laporan.data.alasan,
      detail: laporan.data.detail || null,
      status: "baru",
      tindakan: null,
      dibuatAt: new Date().toISOString(),
    };
    setGroups(current => current.map(item => {
      if (item.detail.id !== grupId || !item.detail.saya.isAnggota || item.laporan.some(keyCocok)) return item;
      return { ...item, laporan: [entri, ...item.laporan] };
    }));
    setTerbuka(false);
  }

  if (grup.laporan.some(keyCocok)) return <p className={styles.feedback} role="status">Laporan terkirim ke pemilik Grup.</p>;

  return terbuka ? (
    <form className={styles.entry} onSubmit={kirim}>
      <h3>Laporkan {target.targetLabel}</h3>
      <p>Laporan dikirim ke pemilik Grup.</p>
      <label className={styles.field}>Alasan laporan
        <select name="alasan" defaultValue="" required>
          <option value="" disabled>Pilih alasan</option>
          {Object.entries(labelAlasan).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className={styles.field}>Detail (opsional)
        <textarea name="detail" maxLength={500} rows={3} />
      </label>
      <div className={styles.actions}>
        <button type="submit" className={styles.primary}>Kirim laporan</button>
        <button type="button" className={styles.secondary} onClick={() => setTerbuka(false)}>Batal</button>
      </div>
    </form>
  ) : (
    <button type="button" className={styles.secondary} aria-label={`Laporkan ${target.targetLabel}`} onClick={() => setTerbuka(true)}>Laporkan</button>
  );
}

export function BlokirAkun({ profil }: { profil: ProfilRingkas }) {
  const { toggleBlokir } = useGrupPreview();
  const [konfirmasi, setKonfirmasi] = useState(false);
  if (profil.id === akunContoh.id) return null;

  return konfirmasi ? (
    <div className={styles.entry}>
      <p>Blokir @{profil.username}? Profil dan Meja yang dikelolanya akan disembunyikan.</p>
      <div className={styles.actions}>
        <button type="button" className={styles.danger} onClick={() => { toggleBlokir(profil); setKonfirmasi(false); }}>Ya, blokir</button>
        <button type="button" className={styles.secondary} onClick={() => setKonfirmasi(false)}>Batal</button>
      </div>
    </div>
  ) : <button type="button" className={styles.secondary} aria-label={`Blokir @${profil.username}`} onClick={() => setKonfirmasi(true)}>Blokir</button>;
}

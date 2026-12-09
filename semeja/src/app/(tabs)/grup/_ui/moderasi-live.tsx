"use client";

// Dev 5 · Blokir & Laporkan dengan data sungguhan (POST/DELETE/GET /api/blocks, POST /api/reports).
// Versi data contoh tetap di moderasi-actions.tsx untuk halaman pratinjau.

import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { ProfilRingkas } from "@/contracts/akun";
import { Id } from "@/contracts/common";
import type { TargetLaporan } from "@/contracts/enums";
import { LaporanBody } from "@/contracts/moderasi";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import { useStudyPreview } from "../../_study/study-preview";
import { pilihanAlasanLaporan } from "./alasan-laporan";
import styles from "./group.module.css";

const pesan = (e: unknown) => (e instanceof AkunApiError || e instanceof Error ? e.message : "Permintaan belum berhasil. Coba lagi.");

/** Tombol Blokir dengan konfirmasi. `onDiblokir` dipanggil setelah server menyimpan blokir. */
export function BlokirAkunLive({ profil, onDiblokir }: { profil: z.infer<typeof ProfilRingkas>; onDiblokir?: () => void }) {
  const { accessToken } = useStudyPreview();
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [status, setStatus] = useState<{ sibuk?: boolean; selesai?: boolean; gagal?: string }>({});

  async function blokir() {
    setStatus({ sibuk: true });
    try {
      await requestAkun("/api/blocks", z.object({ userId: Id }), { token: accessToken, method: "POST", body: { userId: profil.id } });
      setStatus({ selesai: true });
      onDiblokir?.();
    } catch (e) {
      setStatus({ gagal: pesan(e) });
    }
  }

  if (status.selesai) return <p className={styles.feedback} role="status">@{profil.username} diblokir. Buka blokir dari halaman Profil.</p>;
  return konfirmasi ? (
    <div className={styles.entry}>
      <p>Blokir @{profil.username}? Profil dan Meja yang dikelolanya akan disembunyikan.</p>
      {status.gagal && <p role="alert">{status.gagal}</p>}
      <div className={styles.actions}>
        <button type="button" className={styles.danger} disabled={status.sibuk} onClick={() => void blokir()}>
          {status.sibuk ? "Memblokir…" : "Ya, blokir"}
        </button>
        <button type="button" className={styles.secondary} disabled={status.sibuk} onClick={() => setKonfirmasi(false)}>Batal</button>
      </div>
    </div>
  ) : <button type="button" className={styles.secondary} aria-label={`Blokir @${profil.username}`} onClick={() => setKonfirmasi(true)}>Blokir</button>;
}

/** Tombol Laporkan + form alasan. Laporan dikirim ke Owner Grup `grupId`. */
export function LaporkanLive({ grupId, target }: {
  grupId: string;
  target: { targetJenis: z.infer<typeof TargetLaporan>; targetId: string; targetLabel: string };
}) {
  const { accessToken } = useStudyPreview();
  const [terbuka, setTerbuka] = useState(false);
  const [status, setStatus] = useState<{ sibuk?: boolean; terkirim?: boolean; gagal?: string }>({});

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = LaporanBody.safeParse({
      grupId,
      targetJenis: target.targetJenis,
      targetId: target.targetId,
      alasan: data.get("alasan"),
      detail: String(data.get("detail") ?? "").trim() || undefined,
    });
    if (!body.success) return setStatus({ gagal: "Pilih alasan laporan." });
    setStatus({ sibuk: true });
    try {
      await requestAkun("/api/reports", z.object({ id: Id }), { token: accessToken, method: "POST", body: body.data });
      setStatus({ terkirim: true });
    } catch (e) {
      setStatus({ gagal: pesan(e) });
    }
  }

  if (status.terkirim) return <p className={styles.feedback} role="status">Laporan terkirim ke pemilik Grup.</p>;
  return terbuka ? (
    <form className={styles.entry} onSubmit={(event) => void kirim(event)}>
      <h3>Laporkan {target.targetLabel}</h3>
      <p>Laporan dikirim ke pemilik Grup.</p>
      <label className={styles.field}>Alasan laporan
        <select name="alasan" defaultValue="" required>
          <option value="" disabled>Pilih alasan</option>
          {pilihanAlasanLaporan(target.targetJenis).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className={styles.field}>Detail (opsional)
        <textarea name="detail" maxLength={500} rows={3} />
      </label>
      {status.gagal && <p role="alert">{status.gagal}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={status.sibuk}>{status.sibuk ? "Mengirim…" : "Kirim laporan"}</button>
        <button type="button" className={styles.secondary} disabled={status.sibuk} onClick={() => setTerbuka(false)}>Batal</button>
      </div>
    </form>
  ) : (
    <button type="button" className={styles.secondary} aria-label={`Laporkan ${target.targetLabel}`} onClick={() => setTerbuka(true)}>Laporkan</button>
  );
}

/** Daftar akun yang saya blokir, dengan tombol Buka blokir (halaman Profil). */
export function DaftarDiblokirLive({ className }: { className?: string }) {
  const { accessToken } = useStudyPreview();
  const [daftar, setDaftar] = useState<z.infer<typeof ProfilRingkas>[] | null>(null);
  const [gagal, setGagal] = useState("");
  const [ulangan, setUlangan] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    requestAkun("/api/blocks", z.array(ProfilRingkas), { token: accessToken, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) { setDaftar(data); setGagal(""); } })
      .catch((e) => { if (!controller.signal.aborted) setGagal(pesan(e)); });
    return () => controller.abort();
  }, [accessToken, ulangan]);

  async function bukaBlokir(id: string) {
    try {
      await requestAkun(`/api/blocks/${id}`, z.object({ userId: Id }), { token: accessToken, method: "DELETE" });
      setDaftar((current) => current?.filter((item) => item.id !== id) ?? null);
    } catch (e) {
      setGagal(pesan(e));
    }
  }

  return (
    <div className={className}>
      {gagal && <p role="alert">{gagal} <button type="button" className={styles.secondary} onClick={() => setUlangan((n) => n + 1)}>Coba lagi</button></p>}
      {!daftar && !gagal && <p role="status">Memuat…</p>}
      {daftar && !daftar.length && <p>Belum ada akun diblokir.</p>}
      {daftar?.map((item) => (
        <div className={styles.actions} key={item.id}>
          <p>@{item.username}</p>
          <button type="button" className={styles.secondary} onClick={() => void bukaBlokir(item.id)}>Buka blokir</button>
        </div>
      ))}
    </div>
  );
}

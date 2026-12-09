"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useId, useState, type FormEvent } from "react";
import type { z } from "zod";
import { BuatGrupBody, type GrupDetail } from "@/contracts/grup";
import { pesanGagal } from "@/lib/meja-client";
import { visibilitasLabel } from "./group-data";
import styles from "./group.module.css";

type InputGrup = z.infer<typeof BuatGrupBody>;

export function FormGrup({ detail, onSave, onBack }: { detail?: GrupDetail; onSave: (input: InputGrup) => void | Promise<void>; onBack: () => void }) {
  const judulId = useId();
  const [visibilitas, setVisibilitas] = useState<GrupDetail["visibilitas"]>(detail?.visibilitas ?? "publik");
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (menyimpan) return;
    const fields = new FormData(event.currentTarget);
    const hasil = BuatGrupBody.safeParse({
      nama: String(fields.get("nama") ?? "").trim(),
      deskripsi: String(fields.get("deskripsi") ?? "").trim() || undefined,
      visibilitas,
    });
    if (!hasil.success) {
      setError("Isi nama grup dengan 3–60 karakter dan deskripsi maksimal 300 karakter.");
      return;
    }
    setError("");
    setMenyimpan(true);
    try {
      // Setelah berhasil, pemanggil menutup form atau berpindah halaman.
      await onSave(hasil.data);
    } catch (err) {
      setError(pesanGagal(err));
      setMenyimpan(false);
    }
  }

  return (
    <div className={styles.narrow}>
      <TombolNavigasi onClick={onBack} disabled={menyimpan} className={styles.back}>Kembali</TombolNavigasi>
      <h1 className="page-title">{detail ? "Pengaturan grup" : "Buat grup"}</h1>
      <section className="retro-panel" aria-labelledby={judulId}>
        <h2 id={judulId} className="panel-title">{detail ? "Ubah informasi grup" : "Info grup baru"}</h2>
        <form className={styles.panelBody} method="post" onSubmit={submit}>
          <label className={styles.field}>Nama grup
            <input name="nama" defaultValue={detail?.nama} placeholder="Klub Belajar UI" required minLength={3} maxLength={60} disabled={menyimpan} />
          </label>
          <label className={styles.field}>Deskripsi (opsional)
            <textarea name="deskripsi" defaultValue={detail?.deskripsi ?? ""} placeholder="Ceritakan kegiatan grup ini." rows={4} maxLength={300} disabled={menyimpan} />
          </label>
          <fieldset className={styles.field} disabled={menyimpan}>
            <legend>Visibilitas grup</legend>
            <div className={styles.segmented}>
              {(["publik", "privat"] as const).map(value => (
                <label key={value} className={styles.radioOption}>
                  <input type="radio" name="visibilitas" value={value} checked={visibilitas === value} onChange={() => setVisibilitas(value)} />
                  <span>{visibilitasLabel(value)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className={styles.tip}>{visibilitas === "publik" ? "Pengunjung dapat langsung bergabung." : "Pengunjung perlu mengirim permintaan atau menggunakan kode undangan."}</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={menyimpan}>{menyimpan ? "Menyimpan…" : detail ? "Simpan perubahan" : "Buat grup"}</button>
            <button type="button" className={styles.secondary} disabled={menyimpan} onClick={onBack}>Batal</button>
          </div>
        </form>
      </section>
    </div>
  );
}

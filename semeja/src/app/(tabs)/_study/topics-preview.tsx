"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { BuatTopikBody, Topik } from "@/contracts/akun";
import { Id } from "@/contracts/common";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import { durasiBelajar } from "./preview-data";
import { useStudyPreview } from "./study-preview";
import styles from "./study.module.css";

type TopicView = { screen: "list" | "add" } | { screen: "edit" | "delete"; item: Topik };
// Warna default topik baru, bergiliran; diambil dari set avatar palet Windows 98.
const colors = ["#6139B4", "#F5DF68", "#F6AFD1", "#79D9C4", "#9DBBFF", "#FFA77E"];

export function TopikPreview() {
  const { topik, topikAktif, setTopik, sesi, accessToken } = useStudyPreview();
  const [view, setView] = useState<TopicView>({ screen: "list" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sibuk, setSibuk] = useState(false);

  function show(next: TopicView) {
    setView(next);
    setMessage("");
    setError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sibuk) return;
    const form = new FormData(event.currentTarget);
    const checked = BuatTopikBody.safeParse({ nama: String(form.get("nama") ?? "").trim() });
    if (!checked.success) {
      setError("Tulis nama topik sebelum menyimpan.");
      return;
    }

    setSibuk(true);
    setError("");
    const item = view.screen === "edit" ? view.item : null;
    try {
      const hasil = await requestAkun(item ? `/api/topics/${item.id}` : "/api/topics", Topik, {
        token: accessToken,
        method: item ? "PATCH" : "POST",
        body: item ? checked.data : { ...checked.data, warna: colors[topik.length % colors.length] },
      });
      setTopik(current => item ? current.map(entry => entry.id === hasil.id ? hasil : entry) : [...current, hasil]);
      setMessage(item ? "Perubahan topik tersimpan." : "Topik berhasil ditambahkan.");
      setView({ screen: "list" });
    } catch (error) {
      setError(error instanceof AkunApiError ? error.message : "Topik belum tersimpan. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  async function remove(item: Topik) {
    if (sibuk) return;
    setSibuk(true);
    setError("");
    try {
      const hasil = await requestAkun(`/api/topics/${item.id}`, z.object({ id: Id }), {
        token: accessToken, method: "DELETE",
      });
      setTopik(current => current.filter(entry => entry.id !== hasil.id));
      setView({ screen: "list" });
      setMessage("Topik berhasil dihapus.");
    } catch (error) {
      setError(error instanceof AkunApiError ? error.message : "Topik belum terhapus. Coba lagi.");
    } finally {
      setSibuk(false);
    }
  }

  if (view.screen === "delete") {
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">Hapus topik</h1>
        <section className="retro-panel" aria-labelledby="delete-topic-title">
          <h2 className="panel-title" id="delete-topic-title">Konfirmasi topik</h2>
          <div className={styles.form}>
            <p>Hapus topik <strong>{view.item.nama}</strong> dari daftar belajar?</p>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.actions}>
              <button type="button" className={styles.danger} onClick={() => remove(view.item)} disabled={sibuk}>Ya, hapus topik</button>
              <button type="button" className={styles.secondary} onClick={() => show({ screen: "edit", item: view.item })} disabled={sibuk}>Batal</button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (view.screen !== "list") {
    const item = view.screen === "edit" ? view.item : null;
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">{item ? "Ubah topik" : "Tambah topik"}</h1>
        <section className="retro-panel" aria-labelledby="topic-form-title">
          <h2 className="panel-title" id="topic-form-title">Topik belajar</h2>
          <form key={item?.id ?? "baru"} className={styles.form} method="post" onSubmit={save}>
            <label className={styles.field}>Nama topik
              <input name="nama" maxLength={40} defaultValue={item?.nama} placeholder="Persiapan interview" required />
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary} disabled={sibuk}>Simpan topik</button>
              {item && <button type="button" className={styles.danger} onClick={() => show({ screen: "delete", item })} disabled={sibuk}>Hapus topik</button>}
              <button type="button" className={styles.secondary} onClick={() => show({ screen: "list" })} disabled={sibuk}>Batal</button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.narrow}>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Topik belajar</h1>
          <p>Topik dipakai pada timer dan statistik.</p>
        </div>
        <TombolNavigasi href="/">Kembali ke Timer</TombolNavigasi>
      </header>
      {message && <p className={styles.notice} role="status">{message}</p>}
      <section className="retro-panel" aria-labelledby="topic-list-title">
        <h2 className="panel-title" id="topic-list-title">Daftar topik</h2>
        <div className={styles.topicChoices}>
          {topik.length === 0 && <p className={styles.muted}>Belum ada topik belajar.</p>}
          {topik.map(item => {
            const waktu = sesi.reduce((total, entry) => total + (entry.topik.id === item.id ? entry.durasiDetik : 0), 0);
            return (
              <button key={item.id} type="button" className={styles.topicRow} onClick={() => show({ screen: "edit", item })}>
                <span className={styles.topicMark} style={{ backgroundColor: item.warna }} aria-hidden="true">▸</span>
                <span>{item.nama}</span>
                {item.id === topikAktif?.id ? <small>Topik aktif</small> : waktu > 0 && <small>{durasiBelajar(waktu)} di tab ini</small>}
              </button>
            );
          })}
          <button type="button" className={styles.primary} onClick={() => show({ screen: "add" })}>Tambah topik</button>
        </div>
      </section>
    </div>
  );
}

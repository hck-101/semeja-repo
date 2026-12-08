"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { BuatTopikBody, type Topik } from "@/contracts/akun";
import { durasiBelajar, statistikContoh } from "./preview-data";
import { useStudyPreview } from "./study-preview";
import styles from "./study.module.css";

type TopicView = { screen: "list" | "add" } | { screen: "edit" | "delete"; item: Topik };
const colors = ["#6DCCBD", "#CAB8E8", "#FFA54D"];

export function TopikPreview() {
  const { topik, topikAktif, setTopik, sesi } = useStudyPreview();
  const [view, setView] = useState<TopicView>({ screen: "list" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function show(next: TopicView) {
    setView(next);
    setMessage("");
    setError("");
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const checked = BuatTopikBody.safeParse({ nama: String(form.get("nama") ?? "").trim() });
    if (!checked.success) {
      setError("Tulis nama topik sebelum menyimpan.");
      return;
    }

    if (view.screen === "edit") {
      setTopik(current => current.map(item => item.id === view.item.id ? { ...item, nama: checked.data.nama } : item));
      setMessage("Perubahan topik tersimpan.");
    } else {
      const id = crypto.randomUUID();
      setTopik(current => [
        ...current,
        { id, nama: checked.data.nama, warna: colors[current.length % colors.length], urutan: (current.at(-1)?.urutan ?? -1) + 1 },
      ]);
      setMessage("Topik berhasil ditambahkan.");
    }
    setView({ screen: "list" });
    setError("");
  }

  function remove(item: Topik) {
    setTopik(current => current.filter(entry => entry.id !== item.id));
    setView({ screen: "list" });
    setMessage("Topik berhasil dihapus.");
  }

  if (view.screen === "delete") {
    return (
      <div className={styles.narrow}>
        <h1 className="page-title">Hapus topik</h1>
        <section className="retro-panel" aria-labelledby="delete-topic-title">
          <h2 className="panel-title" id="delete-topic-title">Konfirmasi topik</h2>
          <div className={styles.form}>
            <p>Hapus topik <strong>{view.item.nama}</strong> dari daftar belajar?</p>
            <div className={styles.actions}>
              <button type="button" className={styles.danger} onClick={() => remove(view.item)}>Ya, hapus topik</button>
              <button type="button" className={styles.secondary} onClick={() => show({ screen: "edit", item: view.item })}>Batal</button>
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
        <h1 className="page-title">{item ? "Edit topik" : "Tambah topik"}</h1>
        <section className="retro-panel" aria-labelledby="topic-form-title">
          <h2 className="panel-title" id="topic-form-title">Topik belajar</h2>
          <form key={item?.id ?? "baru"} className={styles.form} method="post" onSubmit={save}>
            <label className={styles.field}>Nama topik
              <input name="nama" maxLength={40} defaultValue={item?.nama} placeholder="Persiapan interview" required />
            </label>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary}>Simpan topik</button>
              {item && <button type="button" className={styles.danger} onClick={() => show({ screen: "delete", item })}>Hapus topik</button>}
              <button type="button" className={styles.secondary} onClick={() => show({ screen: "list" })}>Batal</button>
            </div>
          </form>
        </section>
      </div>
    );
  }

  const hari = statistikContoh("day", sesi, topik);

  return (
    <div className={styles.narrow}>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Topik belajar</h1>
          <p>Topik dipakai pada timer dan statistik.</p>
        </div>
        <Link href="/" className={styles.secondary}>Kembali ke Timer</Link>
      </header>
      {message && <p className={styles.notice} role="status">{message}</p>}
      <section className="retro-panel" aria-labelledby="topic-list-title">
        <h2 className="panel-title" id="topic-list-title">Daftar topik</h2>
        <div className={styles.topicChoices}>
          {topik.length === 0 && <p className={styles.muted}>Belum ada topik belajar.</p>}
          {topik.map(item => {
            const waktu = hari.perTopik.find(entry => entry.topicId === item.id)?.detik ?? 0;
            return (
              <button key={item.id} type="button" className={styles.topicRow} onClick={() => show({ screen: "edit", item })}>
                <span className={styles.topicMark} style={{ backgroundColor: item.warna }} aria-hidden="true">▸</span>
                <span>{item.nama}</span>
                <small>{item.id === topikAktif?.id ? "Topik aktif" : durasiBelajar(waktu)}</small>
              </button>
            );
          })}
          <button type="button" className={styles.primary} onClick={() => show({ screen: "add" })}>Tambah topik</button>
        </div>
      </section>
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { formatDurasi } from "@/contracts/clock";
import { MintaUploadBody, RAK_MIME_DIIZINKAN, TambahLinkBody, type Leaderboard } from "@/contracts/grup";
import { akunContoh, type GrupPreviewData, type MateriGrup } from "./group-data";
import type { UpdateGrup } from "./group-owner-panels";
import styles from "./group.module.css";

function tipeMateri(item: MateriGrup) {
  if (item.jenis === "link") return "Tautan";
  return item.mime === "application/pdf" ? "PDF" : "File";
}

function ukuranMateri(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function RakPanel({ group, onUpdate }: { group: GrupPreviewData; onUpdate: UpdateGrup }) {
  const [dibuka, setDibuka] = useState<string | null>(null);
  const [hapus, setHapus] = useState<string | null>(null);
  const [jenis, setJenis] = useState<"link" | "file" | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const materi = group.rak.find(item => item.id === dibuka);

  function tambah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const judul = String(values.get("judul") ?? "").trim();
    if (!judul) {
      setError("Isi judul materi sebelum menyimpan.");
      return;
    }

    const base = { id: crypto.randomUUID(), judul, uploader: akunContoh, dibuatAt: new Date().toISOString(), fileUrl: null };
    let item: MateriGrup;
    if (jenis === "link") {
      const result = TambahLinkBody.safeParse({ jenis, judul, url: String(values.get("url") ?? "").trim() });
      if (!result.success || !/^https?:\/\//i.test(result.data.url)) {
        setError("Masukkan tautan yang dimulai dengan http:// atau https://.");
        return;
      }
      item = { ...base, jenis, url: result.data.url, mime: null, ukuranByte: null };
    } else {
      const file = values.get("file");
      const result = file instanceof File && MintaUploadBody.safeParse({ namaFile: file.name, mime: file.type, ukuran: file.size });
      if (!result || !result.success) {
        setError("Pilih file PDF, gambar, atau dokumen yang didukung, maksimal 10 MB.");
        return;
      }
      item = { ...base, jenis: "file", url: null, mime: result.data.mime, ukuranByte: result.data.ukuran };
    }

    onUpdate(current => ({ ...current, rak: [...current.rak, item] }));
    setJenis(null);
    setError("");
    setStatus("Materi ditambahkan ke Rak contoh.");
  }

  if (materi) {
    const alamat = materi.url ?? materi.fileUrl;
    return (
      <section className="retro-panel" aria-labelledby="grup-baca-materi-title">
        <h2 id="grup-baca-materi-title" className="panel-title">Baca materi</h2>
        <div className={styles.panelBody}>
          <div className={styles.document}>
            <span aria-hidden="true">▤</span>
            <h3>{materi.judul}</h3>
            <p>{tipeMateri(materi)}{materi.ukuranByte && ` · ${ukuranMateri(materi.ukuranByte)}`}</p>
          </div>
          <p>Diunggah oleh @{materi.uploader.username}.</p>
          {!alamat && <p>Ini adalah tampilan pratinjau file Rak.</p>}
          <div className={styles.actions}>
            {alamat && <a className={styles.primary} href={alamat} target="_blank" rel="noreferrer">Buka {materi.jenis === "link" ? "tautan" : "file"}</a>}
            <button type="button" className={styles.secondary} onClick={() => setDibuka(null)}>Kembali ke Rak</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-rak-title">
      <h2 id="grup-rak-title" className="panel-title">Rak materi grup</h2>
      <div className={styles.panelBody}>
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} aria-pressed={jenis === "link"} onClick={() => { setJenis("link"); setError(""); }}>Tambah tautan</button>
          <button type="button" className={styles.secondary} aria-pressed={jenis === "file"} onClick={() => { setJenis("file"); setError(""); }}>Tambah file</button>
        </div>
        {jenis && (
          <form key={jenis} className={styles.entry} method="post" onSubmit={tambah}>
            <label className={styles.field}>Judul materi<input name="judul" maxLength={100} required /></label>
            {jenis === "link" ? (
              <label className={styles.field}>URL materi<input name="url" type="url" placeholder="https://…" required /></label>
            ) : (
              <label className={styles.field}>File materi (maks. 10 MB)
                <input name="file" type="file" accept={RAK_MIME_DIIZINKAN.join(",")} required />
              </label>
            )}
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary}>Simpan materi</button>
              <button type="button" className={styles.secondary} onClick={() => { setJenis(null); setError(""); }}>Batal</button>
            </div>
          </form>
        )}
        {status && <p role="status" className={styles.feedback}>{status}</p>}
        {!group.rak.length && <p>Belum ada materi di Rak.</p>}
        <ul className={styles.stack}>
          {group.rak.map(item => (
            <li key={item.id} className={styles.entry}>
              <button type="button" className={styles.recordLink} onClick={() => setDibuka(item.id)}>
                <span className={styles.personIcon} aria-hidden="true">{item.jenis === "file" ? "▤" : "↗"}</span>
                <span><strong>{item.judul}</strong><small>{tipeMateri(item)}{item.ukuranByte && ` · ${ukuranMateri(item.ukuranByte)}`} · @{item.uploader.username}</small></span>
                <span aria-hidden="true">›</span>
              </button>
              {(group.detail.saya.peran === "owner" || item.uploader.id === akunContoh.id) && (
                hapus === item.id ? (
                  <div className={styles.actions}>
                    <button type="button" className={styles.danger} onClick={() => {
                      onUpdate(current => ({ ...current, rak: current.rak.filter(entry => entry.id !== item.id) }));
                      setHapus(null);
                      setStatus("Materi dihapus dari Rak contoh.");
                    }}>Ya, hapus materi</button>
                    <button type="button" className={styles.secondary} onClick={() => setHapus(null)}>Batal</button>
                  </div>
                ) : <button type="button" className={styles.inline} aria-label={`Hapus materi ${item.judul}`} onClick={() => setHapus(item.id)}>Hapus materi</button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

type Peringkat = z.infer<typeof Leaderboard>;
const durasiContoh: Record<string, { detik: number; jumlahMeja: number }> = {
  rina: { detik: 22_800, jumlahMeja: 4 },
  budi: { detik: 18_600, jumlahMeja: 3 },
  nara: { detik: 14_400, jumlahMeja: 2 },
  sari: { detik: 9_000, jumlahMeja: 1 },
};

function peringkatContoh(group: GrupPreviewData, range: Peringkat["range"]): Peringkat {
  const multiplier = range === "week" ? 1 : 3;
  const baris = group.agenda.length || group.riwayat.length
    ? group.anggota.flatMap(({ profil }) => {
        const nilai = durasiContoh[profil.username];
        return nilai ? [{ profil, detik: nilai.detik * multiplier, jumlahMeja: nilai.jumlahMeja * multiplier, isSaya: profil.id === akunContoh.id }] : [];
      }).sort((a, b) => b.detik - a.detik)
    : [];
  return {
    range,
    mulai: range === "week" ? "2026-12-06T17:00:00.000Z" : null,
    baris: baris.map((item, index) => ({ ...item, peringkat: index + 1 })),
  };
}

export function LeaderboardPanel({ group }: { group: GrupPreviewData }) {
  const [range, setRange] = useState<Peringkat["range"]>("week");
  const data = peringkatContoh(group, range);
  return (
    <section className="retro-panel" aria-labelledby="grup-peringkat-title">
      <h2 id="grup-peringkat-title" className="panel-title">Leaderboard</h2>
      <div className={styles.panelBody}>
        <div className={styles.segmented} role="group" aria-label="Periode leaderboard">
          <button type="button" aria-pressed={range === "week"} onClick={() => setRange("week")}>Minggu ini</button>
          <button type="button" aria-pressed={range === "all"} onClick={() => setRange("all")}>Sepanjang waktu</button>
        </div>
        <p>Peringkat berdasarkan waktu belajar di Meja grup ini.</p>
        {!data.baris.length && <p>Belum ada sesi Meja untuk ditampilkan.</p>}
        <ol className={styles.stack}>
          {data.baris.map(item => (
            <li key={item.profil.id} className={`${styles.rankRow} ${item.isSaya ? styles.rankMine : ""}`}>
              <strong className={styles.rankNumber}>{item.peringkat}.</strong>
              <span>{item.profil.nama}{item.isSaya && " (kamu)"}</span>
              <span>{formatDurasi(item.detik)} · {item.jumlahMeja} Meja</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

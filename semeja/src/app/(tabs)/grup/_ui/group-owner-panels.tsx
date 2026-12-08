"use client";
// Panel khusus Grup (Dev 2): anggota, permintaan gabung, moderasi (masih pratinjau), dan kode undangan.

import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { PEMBEKUAN_HARI, type LaporanUntukOwner, type TindakLaporanBody } from "@/contracts/moderasi";
import { Username } from "@/contracts/akun";
import { keluarkanAnggota, putuskanPermintaan, tambahAnggota, ubahIzinBukaMeja, type Hasil } from "./group-api";
import type { GrupPreviewData, PermintaanGrup } from "./group-data";
import styles from "./group.module.css";

/** Ubah data Grup di state lokal. Hanya untuk panel yang belum punya API (Rak, Moderasi). */
export type UpdateGrup = (update: (group: GrupPreviewData) => GrupPreviewData) => void;
/** Ambil ulang data Grup dari server setelah aksi berhasil. Mengembalikan pesan error, atau null. */
export type MuatUlangGrup = () => Promise<string | null>;
type Tindakan = z.infer<typeof TindakLaporanBody>["aksi"];

/**
 * Jalankan satu aksi API, lalu ambil ulang data Grup supaya tampilan sama dengan server.
 * @returns pesan error untuk ditampilkan, atau null jika berhasil.
 */
async function aksiLaluMuatUlang<T>(aksi: Promise<Hasil<T>>, onRefresh: MuatUlangGrup): Promise<string | null> {
  const hasil = await aksi;
  if (!hasil.ok) return hasil.message;
  return onRefresh();
}

/**
 * Panel daftar anggota. Owner bisa menambah lewat username, mengatur izin buka Meja, dan mengeluarkan anggota.
 * @param group data Grup dari API.
 * @param onRefresh ambil ulang data Grup setelah perubahan.
 */
export function AnggotaPanel({ group, onRefresh }: { group: GrupPreviewData; onRefresh: MuatUlangGrup }) {
  const owner = group.detail.saya.peran === "owner";
  const grupId = group.detail.id;
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [hapusId, setHapusId] = useState<string | null>(null);
  // Mencegah aksi terkirim dua kali selama request berjalan.
  const [sibuk, setSibuk] = useState(false);

  /** Jalankan aksi; tampilkan error, atau pesan sukses setelah data diambil ulang. */
  async function jalankan<T>(aksi: Promise<Hasil<T>>, pesanSukses: string): Promise<boolean> {
    setSibuk(true);
    setError("");
    setStatus("");
    const galat = await aksiLaluMuatUlang(aksi, onRefresh);
    setSibuk(false);
    if (galat) {
      setError(galat);
      return false;
    }
    setStatus(pesanSukses);
    return true;
  }

  async function tambah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    // Validasi format di klien dulu supaya pesan langsung muncul tanpa menunggu server.
    const username = Username.safeParse(String(new FormData(form).get("username") ?? "").trim());
    if (!username.success) {
      setError("Isi username 3–20 karakter dengan huruf kecil, angka, titik, atau garis bawah.");
      return;
    }
    if (await jalankan(tambahAnggota(grupId, username.data), "Anggota ditambahkan.")) form.reset();
  }

  async function hapus(id: string) {
    setHapusId(null);
    await jalankan(keluarkanAnggota(grupId, id), "Anggota dikeluarkan dari grup.");
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-anggota-title">
      <h2 id="grup-anggota-title" className="panel-title">Anggota</h2>
      <div className={styles.panelBody}>
        {/* Form tambah anggota (Owner) */}
        {owner && (
          <form className={styles.inlineForm} method="post" onSubmit={tambah}>
            <label className={styles.field}>Tambah lewat username
              <input name="username" placeholder="contoh: alya" autoCapitalize="none" required maxLength={20} />
            </label>
            <button type="submit" className={styles.primary} disabled={sibuk}>Tambah anggota</button>
          </form>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {status && <p role="status" className={styles.feedback}>{status}</p>}
        {/* Daftar anggota */}
        <ul className={styles.stack}>
          {group.anggota.map(({ profil, peran, bolehBukaMeja }) => (
            <li key={profil.id} className={styles.entry}>
              <div className={styles.entryHeader}>
                <span className={styles.personIcon} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
                <div>
                  <h3>{profil.nama}</h3>
                  <p>@{profil.username} · {peran === "owner" ? "Owner" : "Anggota"}</p>
                </div>
              </div>
              <p>{bolehBukaMeja ? "Boleh buka Meja" : "Belum punya izin buka Meja"}</p>
              {owner && peran !== "owner" && (
                hapusId === profil.id ? (
                  <div className={styles.actions}>
                    <button type="button" className={styles.danger} disabled={sibuk} onClick={() => hapus(profil.id)}>Ya, keluarkan {profil.nama}</button>
                    <button type="button" className={styles.secondary} onClick={() => setHapusId(null)}>Batal</button>
                  </div>
                ) : (
                  <div className={styles.actions}>
                    <button type="button" className={styles.secondary} aria-pressed={bolehBukaMeja} disabled={sibuk}
                      aria-label={`Izin buka Meja untuk ${profil.nama}`}
                      onClick={() => jalankan(
                        ubahIzinBukaMeja(grupId, profil.id, !bolehBukaMeja),
                        bolehBukaMeja ? "Izin Host dicabut." : "Izin Host diberikan.",
                      )}>{bolehBukaMeja ? "Cabut izin Host" : "Beri izin Host"}</button>
                    <button type="button" className={styles.inline} disabled={sibuk} aria-label={`Keluarkan ${profil.nama}`} onClick={() => setHapusId(profil.id)}>Keluarkan</button>
                  </div>
                )
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * Panel permintaan gabung (Owner Grup privat): setujui atau tolak.
 * Setelah diputuskan, data diambil ulang; permintaan itu hilang dari daftar karena API hanya mengirim yang pending.
 * @param group data Grup dari API.
 * @param onRefresh ambil ulang data Grup setelah perubahan.
 */
export function PermintaanPanel({ group, onRefresh }: { group: GrupPreviewData; onRefresh: MuatUlangGrup }) {
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function putuskan(item: PermintaanGrup, keputusan: "diterima" | "ditolak") {
    setSibuk(true);
    setError("");
    setStatus("");
    const galat = await aksiLaluMuatUlang(putuskanPermintaan(group.detail.id, item.id, keputusan), onRefresh);
    setSibuk(false);
    if (galat) setError(galat);
    else setStatus(`Permintaan @${item.profil.username} ${keputusan}.`);
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-permintaan-title">
      <h2 id="grup-permintaan-title" className="panel-title">Permintaan gabung</h2>
      <div className={styles.panelBody}>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {status && <p role="status" className={styles.feedback}>{status}</p>}
        {!group.permintaan.length && <p>Belum ada permintaan gabung.</p>}
        {group.permintaan.map(item => (
          <article key={item.id} className={styles.entry}>
            <div className={styles.entryHeader}>
              <span className={styles.personIcon} aria-hidden="true">{item.profil.nama.charAt(0)}</span>
              <div>
                <h3>{item.profil.nama}</h3>
                <p>@{item.profil.username}</p>
              </div>
            </div>
            <p>{item.pesan}</p>
            {item.status === "pending" ? (
              <div className={styles.actions}>
                <button type="button" className={styles.primary} disabled={sibuk} aria-label={`Setujui ${item.profil.nama}`} onClick={() => putuskan(item, "diterima")}>Setujui</button>
                <button type="button" className={styles.secondary} disabled={sibuk} aria-label={`Tolak ${item.profil.nama}`} onClick={() => putuskan(item, "ditolak")}>Tolak</button>
              </div>
            ) : <p role="status" className={styles.feedback}>Permintaan {item.status}.</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

const tindakanLabel: Record<Tindakan, string> = {
  abaikan: "Diabaikan",
  hapus_konten: "Konten dihapus",
  bekukan: "Pengguna dibekukan",
};

/**
 * Panel laporan & pembekuan untuk Owner.
 * Masih pratinjau: API laporan & pembekuan (P1) belum ada, jadi data kosong dan perubahan hanya di state lokal.
 */
export function ModerasiPanel({ group, onUpdate }: { group: GrupPreviewData; onUpdate: UpdateGrup }) {
  const [konfirmasi, setKonfirmasi] = useState<{ id: string; aksi: Tindakan } | null>(null);
  const [status, setStatus] = useState("");

  function tindak(laporan: LaporanUntukOwner, aksi: Tindakan) {
    const sekarang = new Date();
    const pembekuan = {
      id: crypto.randomUUID(),
      profil: laporan.penanggungJawab,
      sampai: new Date(sekarang.getTime() + PEMBEKUAN_HARI * 86_400_000).toISOString(),
      laporanId: laporan.id,
      dibuatAt: sekarang.toISOString(),
    };

    onUpdate(current => ({
      ...current,
      laporan: current.laporan.map(item => item.id === laporan.id ? { ...item, tindakan: aksi, status: "selesai" } : item),
      rak: aksi === "hapus_konten" ? current.rak.filter(item => item.id !== laporan.targetId) : current.rak,
      pembekuan: aksi === "bekukan"
        ? [...current.pembekuan.filter(item => item.profil.id !== pembekuan.profil.id), pembekuan]
        : current.pembekuan,
    }));
    setKonfirmasi(null);
    setStatus(`${tindakanLabel[aksi]} pada pratinjau.`);
  }

  return (
    <div className={styles.stack}>
      <section className="retro-panel" aria-labelledby="grup-laporan-title">
        <h2 id="grup-laporan-title" className="panel-title">Laporan Grup</h2>
        <div className={styles.panelBody}>
          {status && <p role="status" className={styles.feedback}>{status}</p>}
          {!group.laporan.length && <p>Belum ada laporan.</p>}
          {group.laporan.map(item => (
            <article key={item.id} className={styles.entry}>
              <h3>{item.targetLabel}</h3>
              <p>Alasan: {item.alasan.replaceAll("_", " ")} · Pelapor @{item.pelapor.username}</p>
              {item.detail && <p>{item.detail}</p>}
              {item.tindakan ? <p className={styles.feedback}>{tindakanLabel[item.tindakan]}</p> : (
                konfirmasi?.id === item.id ? (
                  <>
                    <p>{konfirmasi.aksi === "bekukan" ? `Bekukan @${item.penanggungJawab.username} selama ${PEMBEKUAN_HARI} hari di grup ini?` : "Hapus materi ini dari Rak grup?"}</p>
                    <div className={styles.actions}>
                      <button type="button" className={styles.danger} onClick={() => tindak(item, konfirmasi.aksi)}>Konfirmasi tindakan</button>
                      <button type="button" className={styles.secondary} onClick={() => setKonfirmasi(null)}>Batal</button>
                    </div>
                  </>
                ) : (
                  <div className={styles.actions}>
                    <button type="button" className={styles.secondary} onClick={() => tindak(item, "abaikan")}>Abaikan</button>
                    {item.targetJenis === "rak_item" && <button type="button" className={styles.secondary}
                      onClick={() => setKonfirmasi({ id: item.id, aksi: "hapus_konten" })}>Hapus konten</button>}
                    <button type="button" className={styles.danger} onClick={() => setKonfirmasi({ id: item.id, aksi: "bekukan" })}>Bekukan {PEMBEKUAN_HARI} hari</button>
                  </div>
                )
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="retro-panel" aria-labelledby="grup-beku-title">
        <h2 id="grup-beku-title" className="panel-title">Pembekuan aktif</h2>
        <div className={styles.panelBody}>
          {!group.pembekuan.length && <p>Belum ada anggota yang dibekukan.</p>}
          {group.pembekuan.map(item => (
            <article key={item.id} className={styles.entry}>
              <h3>{item.profil.nama}</h3>
              <p>Sampai {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(item.sampai))}</p>
              <button type="button" className={styles.secondary} onClick={() => {
                onUpdate(current => ({ ...current, pembekuan: current.pembekuan.filter(entry => entry.id !== item.id) }));
                setStatus("Pembekuan dicabut pada pratinjau.");
              }}>Cabut pembekuan</button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Panel kode undangan (Owner).
 * @param kode `inviteCode` dari `GrupDetail`; server hanya mengisinya untuk Owner.
 */
export function UndanganPanel({ kode }: { kode: string }) {
  const [status, setStatus] = useState("");
  async function salin() {
    try {
      await navigator.clipboard.writeText(kode);
      setStatus("Kode undangan disalin.");
    } catch {
      setStatus("Pilih kode di atas untuk menyalinnya.");
    }
  }
  return (
    <section className="retro-panel" aria-labelledby="grup-undangan-title">
      <h2 id="grup-undangan-title" className="panel-title">Undang teman</h2>
      <div className={styles.panelBody}>
        <label className={styles.field}>Kode undangan
          <input readOnly value={kode} onFocus={event => event.currentTarget.select()} />
        </label>
        <p>Teman bisa memakai kode ini di form Gabung dengan kode.</p>
        <button type="button" className={styles.primary} onClick={salin}>Salin kode</button>
        {status && <p role="status" className={styles.feedback}>{status}</p>}
      </div>
    </section>
  );
}

// Panel Meja, Anggota, Rak, Leaderboard, Permintaan gabung, & Moderasi yang tersambung ke API Grup (Dev 2). Client Component.
// Versi data contoh ada di group-owner-panels.tsx dan tetap dipakai untuk Grup contoh.
"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Username } from "@/contracts/akun";
import { formatDurasi } from "@/contracts/clock";
import { MintaUploadBody, RAK_MIME_DIIZINKAN, TambahLinkBody } from "@/contracts/grup";
import type { MejaRingkas } from "@/contracts/meja";
import { PEMBEKUAN_HARI } from "@/contracts/moderasi";
import {
  ambilLeaderboardGrup, batalkanPembekuanGrup, daftarAnggotaGrup, daftarLaporanGrupApi, daftarMejaGrupApi, daftarPembekuanGrup, daftarPermintaanPending, daftarRakGrup, hapusAnggotaGrup, hapusRakGrup, pesanGagalGrup,
  putuskanPermintaan, tambahAnggotaGrup, tindakLaporanGrup, tambahLinkRakGrup, ubahIzinBukaMeja, unggahFileRakGrup,
  type AnggotaGrup, type LaporanGrup, type LeaderboardGrup, type MejaGrupData, type PembekuanGrup, type PermintaanGabung, type RakItemGrup,
} from "@/lib/grup-client";
import { formatJamMeja, formatTanggalMeja, labelAktivitas } from "../../_meja/jadwal-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { useStudyPreview } from "../../_study/study-preview";
import { formatPembekuan } from "./grup-preview-store";
import { MateriPreview, tipeMateri, ukuranMateri } from "./materi-preview";
import { labelAlasanLaporan } from "./alasan-laporan";
import { LaporkanLive } from "./moderasi-live";
import styles from "./group.module.css";

/** Hasil muat data panel: belum ada (memuat), berhasil, atau gagal dengan pesan. */
type Muat<T> = { data: T } | { gagal: string } | undefined;

/**
 * Daftar anggota Grup dari API. Owner bisa menambah lewat username, memberi/mencabut izin
 * buka Meja, dan mengeluarkan anggota.
 * @param grupId Id Grup.
 * @param isOwner Apakah pengguna login adalah Owner (menampilkan kontrol Owner).
 * @param onBerubah Dipanggil setelah jumlah anggota berubah, supaya detail Grup dimuat ulang.
 */
export function AnggotaPanelApi({ grupId, isOwner, onBerubah }: { grupId: string; isOwner: boolean; onBerubah: () => void }) {
  const { accessToken, profil: saya } = useStudyPreview();
  const [hasil, setHasil] = useState<Muat<AnggotaGrup[]>>();
  const [pembekuan, setPembekuan] = useState<Muat<PembekuanGrup[]>>();
  const [ulangan, setUlangan] = useState(0);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  // Id anggota yang sedang menunggu konfirmasi "keluarkan", dan id yang sedang diproses (tombol dikunci).
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [prosesId, setProsesId] = useState<string | null>(null);
  const waktu = useWaktuMeja();

  // Muat ulang daftar setiap kali Grup berganti atau tombol "Coba lagi" ditekan.
  useEffect(() => {
    const controller = new AbortController();
    daftarAnggotaGrup(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, ulangan]);

  useEffect(() => {
    if (!isOwner) return;
    const controller = new AbortController();
    daftarPembekuanGrup(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPembekuan({ data }); })
      .catch(err => { if (!controller.signal.aborted) setPembekuan({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, isOwner, ulangan]);

  const anggotaDibekukan = new Set(
    isOwner && pembekuan && "data" in pembekuan
      ? pembekuan.data.filter(item => Date.parse(item.sampai) > waktu).map(item => item.profil.id)
      : [],
  );

  /** Ganti satu baris anggota di state lokal dengan versi terbaru dari server. */
  function gantiAnggota(baru: AnggotaGrup) {
    setHasil(current => current && "data" in current
      ? { data: current.data.map(item => item.profil.id === baru.profil.id ? baru : item) }
      : current);
  }

  async function tambah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    // Validasi format username di klien dulu supaya pesan error muncul tanpa menunggu server.
    const username = Username.safeParse(String(new FormData(form).get("username") ?? "").trim());
    if (!username.success) {
      setError("Isi nama pengguna 3–20 karakter dengan huruf kecil, angka, titik, atau garis bawah.");
      return;
    }
    setProsesId("tambah");
    setError("");
    try {
      const baru = await tambahAnggotaGrup(grupId, username.data, { token: accessToken });
      setHasil(current => current && "data" in current ? { data: [...current.data, baru] } : current);
      form.reset();
      setStatus(`@${baru.profil.username} ditambahkan ke grup.`);
      onBerubah();
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProsesId(null);
    }
  }

  async function ubahIzin(item: AnggotaGrup) {
    setProsesId(item.profil.id);
    setError("");
    try {
      gantiAnggota(await ubahIzinBukaMeja(grupId, item.profil.id, !item.bolehBukaMeja, { token: accessToken }));
      setStatus(item.bolehBukaMeja ? `Izin pemandu ${item.profil.nama} dicabut.` : `Izin pemandu diberikan kepada ${item.profil.nama}.`);
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProsesId(null);
    }
  }

  async function keluarkan(item: AnggotaGrup) {
    setProsesId(item.profil.id);
    setError("");
    try {
      await hapusAnggotaGrup(grupId, item.profil.id, { token: accessToken });
      setHasil(current => current && "data" in current
        ? { data: current.data.filter(entry => entry.profil.id !== item.profil.id) }
        : current);
      setStatus(`${item.profil.nama} dikeluarkan dari grup.`);
      onBerubah();
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setHapusId(null);
      setProsesId(null);
    }
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-anggota-title">
      <h2 id="grup-anggota-title" className="panel-title">Anggota</h2>
      <div className={styles.panelBody}>
        {/* Form tambah anggota: hanya Owner */}
        {isOwner && (
          <form className={styles.inlineForm} method="post" onSubmit={tambah}>
            <label className={styles.field}>Tambah dengan nama pengguna
              <input name="username" placeholder="contoh: alya" autoCapitalize="none" required maxLength={20} disabled={prosesId === "tambah"} />
            </label>
            <button type="submit" className={styles.primary} disabled={prosesId === "tambah"}>
              {prosesId === "tambah" ? "Menambahkan…" : "Tambah anggota"}
            </button>
          </form>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {status && <p role="status" className={styles.feedback}>{status}</p>}
        {isOwner && pembekuan && "gagal" in pembekuan && (
          <div className={styles.actions}>
            <p role="alert" className={styles.error}>Status pembekuan belum dimuat. {pembekuan.gagal}</p>
            <button type="button" className={styles.secondary} onClick={() => { setPembekuan(undefined); setUlangan(n => n + 1); }}>Muat ulang status pembekuan</button>
          </div>
        )}

        {/* Daftar anggota */}
        {!hasil && <p role="status">Memuat anggota…</p>}
        {hasil && "gagal" in hasil && (
          <div className={styles.actions}>
            <p className={styles.error} role="alert">{hasil.gagal}</p>
            <button type="button" className={styles.secondary} onClick={() => { setHasil(undefined); setUlangan(n => n + 1); }}>Coba lagi</button>
          </div>
        )}
        {hasil && "data" in hasil && (
          <ul className={styles.stack}>
            {hasil.data.map(item => {
              const { profil, peran, bolehBukaMeja } = item;
              const sibuk = prosesId === profil.id;
              const dibekukan = anggotaDibekukan.has(profil.id);
              return (
                <li key={profil.id} className={styles.entry}>
                  <div className={styles.entryHeader}>
                    <span className={styles.personIcon} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
                    <div>
                      <h3>
                        <Link className={styles.profileLink} href={profil.id === saya.id ? "/profil" : `/profil/${profil.username}`}>{profil.nama}</Link>
                      </h3>
                      <p>@{profil.username} · {peran === "owner" ? "Pemilik" : "Anggota"}</p>
                      {dibekukan && <span className={styles.frozenBadge}>Sedang dibekukan</span>}
                    </div>
                  </div>
                  <p>{dibekukan ? "Akses Meja ditangguhkan" : bolehBukaMeja ? "Dapat membuka Meja" : "Belum memiliki izin untuk membuka Meja"}</p>
                  <div className={`${styles.actions} ${styles.memberActions}`} role="group" aria-label={`Tindakan untuk ${profil.nama}`}>
                    {!isOwner && peran !== "owner" && profil.id !== saya.id && (
                      <LaporkanLive grupId={grupId} target={{ targetJenis: "user", targetId: profil.id, targetLabel: profil.nama }} />
                    )}
                    {isOwner && peran !== "owner" && (
                      hapusId === profil.id ? (
                        <div className={`${styles.actions} ${styles.memberConfirmation}`}>
                          <button type="button" className={styles.danger} disabled={sibuk} onClick={() => keluarkan(item)}>
                            {sibuk ? "Mengeluarkan…" : `Ya, keluarkan ${profil.nama}`}
                          </button>
                          <button type="button" className={styles.secondary} disabled={sibuk} onClick={() => setHapusId(null)}>Batal</button>
                        </div>
                      ) : (
                        <>
                          <button type="button" className={styles.secondary} aria-pressed={bolehBukaMeja} disabled={sibuk}
                            aria-label={`Izin buka Meja untuk ${profil.nama}`} onClick={() => ubahIzin(item)}>
                            {bolehBukaMeja ? "Cabut izin pemandu" : "Beri izin pemandu"}
                          </button>
                          <button type="button" className={styles.danger} disabled={sibuk}
                            aria-label={`Keluarkan ${profil.nama}`} onClick={() => setHapusId(profil.id)}>Keluarkan</button>
                        </>
                      )
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

/**
 * Rak materi Grup dari API: lihat, tambah link, unggah file (maks. 10 MB), dan hapus.
 * Hapus hanya muncul untuk pengunggah item itu atau Owner (server juga mengecek).
 * @param grupId Id Grup (pengguna harus anggota).
 * @param isOwner Apakah pengguna login adalah Owner.
 */
export function RakPanelApi({ grupId, isOwner }: { grupId: string; isOwner: boolean }) {
  const { accessToken, profil: saya } = useStudyPreview();
  const [hasil, setHasil] = useState<Muat<RakItemGrup[]>>();
  const [ulangan, setUlangan] = useState(0);
  const [jenis, setJenis] = useState<"link" | "file" | null>(null);
  const [dibuka, setDibuka] = useState<string | null>(null);
  const [hapusId, setHapusId] = useState<string | null>(null);
  const [proses, setProses] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  // Signed URL file berumur 1 jam, jadi daftar dimuat ulang setiap panel dibuka.
  useEffect(() => {
    const controller = new AbortController();
    daftarRakGrup(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, ulangan]);

  async function tambah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (proses) return;
    const values = new FormData(event.currentTarget);
    const judul = String(values.get("judul") ?? "").trim();
    if (!judul || judul.length > 100) {
      setError("Isi judul materi dengan 1–100 karakter.");
      return;
    }

    // Validasi di klien dengan skema kontrak yang sama dengan server, supaya pesan muncul sebelum upload.
    let kirim: () => Promise<RakItemGrup>;
    if (jenis === "link") {
      const url = String(values.get("url") ?? "").trim();
      const cek = TambahLinkBody.safeParse({ jenis, judul, url });
      if (!cek.success || !/^https?:\/\//i.test(url)) {
        setError("Masukkan tautan yang dimulai dengan http:// atau https://.");
        return;
      }
      kirim = () => tambahLinkRakGrup(grupId, judul, url, { token: accessToken });
    } else {
      const file = values.get("file");
      const cek = file instanceof File ? MintaUploadBody.safeParse({ namaFile: file.name, mime: file.type, ukuran: file.size }) : null;
      if (!(file instanceof File) || !cek?.success) {
        setError("Pilih berkas PDF, gambar, atau dokumen yang didukung, maksimal 10 MB.");
        return;
      }
      kirim = () => unggahFileRakGrup(grupId, judul, file, cek.data.mime, { token: accessToken });
    }

    setProses("tambah");
    setError("");
    try {
      const baru = await kirim();
      setHasil(current => current && "data" in current ? { data: [baru, ...current.data] } : current);
      setJenis(null);
      setStatus("Materi ditambahkan ke Rak.");
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProses(null);
    }
  }

  async function hapus(item: RakItemGrup) {
    setProses(item.id);
    setError("");
    try {
      await hapusRakGrup(item.id, { token: accessToken });
      setHasil(current => current && "data" in current ? { data: current.data.filter(entry => entry.id !== item.id) } : current);
      setStatus("Materi dihapus dari Rak.");
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setHapusId(null);
      setProses(null);
    }
  }

  // Layar baca satu materi (link atau file lewat signed URL).
  const materi = hasil && "data" in hasil ? hasil.data.find(item => item.id === dibuka) : undefined;
  if (materi) return <MateriPreview materi={materi} kembali="Kembali ke Rak" onBack={() => setDibuka(null)} />;

  return (
    <section className="retro-panel" aria-labelledby="grup-rak-title">
      <h2 id="grup-rak-title" className="panel-title">Rak materi grup</h2>
      <div className={styles.panelBody}>
        {/* Pilihan jenis materi baru */}
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} aria-pressed={jenis === "link"} disabled={proses === "tambah"}
            onClick={() => { setJenis("link"); setError(""); }}>Tambah tautan</button>
          <button type="button" className={styles.secondary} aria-pressed={jenis === "file"} disabled={proses === "tambah"}
            onClick={() => { setJenis("file"); setError(""); }}>Tambah berkas</button>
        </div>

        {/* Form materi baru */}
        {jenis && (
          <form key={jenis} className={styles.entry} method="post" onSubmit={tambah}>
            <label className={styles.field}>Judul materi<input name="judul" maxLength={100} required readOnly={proses === "tambah"} /></label>
            {jenis === "link" ? (
              <label className={styles.field}>URL materi<input name="url" type="url" placeholder="https://…" required readOnly={proses === "tambah"} /></label>
            ) : (
              <label className={styles.field}>Berkas materi (maksimal 10 MB)
                <input name="file" type="file" accept={RAK_MIME_DIIZINKAN.join(",")} required />
              </label>
            )}
            {error && <p role="alert" className={styles.error}>{error}</p>}
            <div className={styles.actions}>
              <button type="submit" className={styles.primary} disabled={proses === "tambah"}>
                {proses === "tambah" ? (jenis === "file" ? "Mengunggah…" : "Menyimpan…") : "Simpan materi"}
              </button>
              <button type="button" className={styles.secondary} disabled={proses === "tambah"} onClick={() => { setJenis(null); setError(""); }}>Batal</button>
            </div>
          </form>
        )}
        {!jenis && error && <p role="alert" className={styles.error}>{error}</p>}
        {status && <p role="status" className={styles.feedback}>{status}</p>}

        {/* Daftar materi */}
        {!hasil && <p role="status">Memuat Rak…</p>}
        {hasil && "gagal" in hasil && (
          <div className={styles.actions}>
            <p className={styles.error} role="alert">{hasil.gagal}</p>
            <button type="button" className={styles.secondary} onClick={() => { setHasil(undefined); setUlangan(n => n + 1); }}>Coba lagi</button>
          </div>
        )}
        {hasil && "data" in hasil && !hasil.data.length && <p>Belum ada materi di Rak.</p>}
        {hasil && "data" in hasil && (
          <ul className={styles.stack}>
            {hasil.data.map(item => (
              <li key={item.id} className={styles.entry}>
                <button type="button" className={styles.recordLink} onClick={() => setDibuka(item.id)}>
                  <span className={styles.personIcon} aria-hidden="true">{item.jenis === "file" ? "▤" : "↗"}</span>
                  <span><strong>{item.judul}</strong><small>{tipeMateri(item)}{item.ukuranByte ? ` · ${ukuranMateri(item.ukuranByte)}` : ""} · @{item.uploader.username}</small></span>
                  <span aria-hidden="true">›</span>
                </button>

                {item.uploader.id !== saya.id && (
                  <LaporkanLive grupId={grupId} target={{ targetJenis: "rak_item", targetId: item.id, targetLabel: item.judul }} />
                )}

                {/* Hapus: pengunggah atau Owner, dengan konfirmasi */}
                {(isOwner || item.uploader.id === saya.id) && (
                  hapusId === item.id ? (
                    <div className={styles.actions}>
                      <button type="button" className={styles.danger} disabled={proses === item.id} onClick={() => hapus(item)}>
                        {proses === item.id ? "Menghapus…" : "Ya, hapus materi"}
                      </button>
                      <button type="button" className={styles.secondary} disabled={proses === item.id} onClick={() => setHapusId(null)}>Batal</button>
                    </div>
                  ) : <button type="button" className={styles.inline} aria-label={`Hapus materi ${item.judul}`} onClick={() => setHapusId(item.id)}>Hapus materi</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/**
 * Permintaan gabung yang menunggu keputusan Owner, dari API.
 * Setelah diputuskan, permintaan tetap tampil dengan statusnya sampai panel dimuat ulang.
 * @param grupId Id Grup (pengguna harus Owner; server menolak selain itu).
 * @param onBerubah Dipanggil setelah permintaan diterima, supaya jumlah anggota diperbarui.
 */
export function PermintaanPanelApi({ grupId, onBerubah }: { grupId: string; onBerubah: () => void }) {
  const { accessToken } = useStudyPreview();
  const [hasil, setHasil] = useState<Muat<PermintaanGabung[]>>();
  const [ulangan, setUlangan] = useState(0);
  const [error, setError] = useState("");
  const [prosesId, setProsesId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    daftarPermintaanPending(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, ulangan]);

  async function putuskan(item: PermintaanGabung, status: "diterima" | "ditolak") {
    setProsesId(item.id);
    setError("");
    try {
      const baru = await putuskanPermintaan(grupId, item.id, status, { token: accessToken });
      // Simpan status baru di tempat supaya Owner melihat hasil keputusannya.
      setHasil(current => current && "data" in current
        ? { data: current.data.map(entry => entry.id === baru.id ? baru : entry) }
        : current);
      if (status === "diterima") onBerubah();
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProsesId(null);
    }
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-permintaan-title">
      <h2 id="grup-permintaan-title" className="panel-title">Permintaan bergabung</h2>
      <div className={styles.panelBody}>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {!hasil && <p role="status">Memuat permintaan…</p>}
        {hasil && "gagal" in hasil && (
          <div className={styles.actions}>
            <p className={styles.error} role="alert">{hasil.gagal}</p>
            <button type="button" className={styles.secondary} onClick={() => { setHasil(undefined); setUlangan(n => n + 1); }}>Coba lagi</button>
          </div>
        )}
        {hasil && "data" in hasil && !hasil.data.length && <p>Belum ada permintaan bergabung.</p>}

        {/* Kartu per permintaan */}
        {hasil && "data" in hasil && hasil.data.map(item => (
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
                <button type="button" className={styles.primary} disabled={prosesId === item.id}
                  aria-label={`Setujui ${item.profil.nama}`} onClick={() => putuskan(item, "diterima")}>Setujui</button>
                <button type="button" className={styles.secondary} disabled={prosesId === item.id}
                  aria-label={`Tolak ${item.profil.nama}`} onClick={() => putuskan(item, "ditolak")}>Tolak</button>
              </div>
            ) : <p role="status" className={styles.feedback}>Permintaan {item.status}.</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

/**
 * Leaderboard Grup dari API: peringkat waktu belajar di Meja Grup ini (ADR-0008).
 * Tab "Minggu ini" (Senin–Minggu WIB) dan "Sepanjang waktu"; baris milik pengguna login disorot.
 * @param grupId Id Grup.
 */
export function LeaderboardPanelApi({ grupId }: { grupId: string }) {
  const { accessToken } = useStudyPreview();
  const [range, setRange] = useState<LeaderboardGrup["range"]>("week");
  // Hasil disimpan beserta range-nya, supaya saat tab berganti data lama tidak tampil sebagai data range baru.
  const [hasil, setHasil] = useState<{ range: LeaderboardGrup["range"]; muat: Muat<LeaderboardGrup> }>();
  const [ulangan, setUlangan] = useState(0);

  // Muat ulang setiap kali range berganti atau tombol "Coba lagi" ditekan.
  useEffect(() => {
    const controller = new AbortController();
    ambilLeaderboardGrup(grupId, range, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ range, muat: { data } }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ range, muat: { gagal: pesanGagalGrup(err) } }); });
    return () => controller.abort();
  }, [grupId, accessToken, range, ulangan]);

  const muat = hasil?.range === range ? hasil.muat : undefined;

  return (
    <section className="retro-panel" aria-labelledby="grup-peringkat-api-title">
      <h2 id="grup-peringkat-api-title" className="panel-title">Papan peringkat</h2>
      <div className={styles.panelBody}>
        {/* Pilihan periode */}
        <div className={styles.segmented} role="group" aria-label="Periode peringkat Grup">
          <button type="button" aria-pressed={range === "week"} onClick={() => setRange("week")}>Minggu ini</button>
          <button type="button" aria-pressed={range === "all"} onClick={() => setRange("all")}>Sepanjang waktu</button>
        </div>
        <p>
          Peringkat berdasarkan waktu belajar di Meja grup ini yang sudah selesai.
          {muat && "data" in muat && muat.data.mulai && ` Dihitung sejak Senin, ${formatTanggalPeringkat.format(new Date(muat.data.mulai))}.`}
        </p>

        {/* Isi: memuat, gagal, kosong, atau daftar peringkat */}
        {!muat && <p role="status">Memuat peringkat Grup…</p>}
        {muat && "gagal" in muat && (
          <>
            <p className={styles.error} role="alert">{muat.gagal}</p>
            <button type="button" className={styles.secondary} onClick={() => setUlangan(n => n + 1)}>Coba lagi</button>
          </>
        )}
        {muat && "data" in muat && muat.data.baris.length === 0 && (
          <p>{range === "week" ? "Belum ada Meja yang selesai minggu ini." : "Belum ada Meja yang selesai di grup ini."}</p>
        )}
        {muat && "data" in muat && muat.data.baris.length > 0 && (
          <ol className={styles.stack}>
            {/* Server mengirim 20 besar + baris saya; jika saya di luar 20 besar, nomor peringkatnya melompat */}
            {muat.data.baris.map(item => (
              <li key={item.profil.id} className={`${styles.rankRow} ${item.isSaya ? styles.rankMine : ""}`}>
                <strong className={styles.rankNumber}>{item.peringkat}.</strong>
                <span>{item.profil.nama}{item.isSaya && " (Anda)"}</span>
                <span>{formatDurasi(item.detik)} · {item.jumlahMeja} Meja</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

/** Label status Meja yang belum berakhir, untuk baris "Meja akan datang". */
const labelStatusMeja: Record<MejaRingkas["status"], string> = {
  terjadwal: "Terjadwal",
  berlangsung: "Sedang berlangsung",
  istirahat: "Sedang istirahat",
  jeda: "Dijeda",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

/**
 * Tab Meja di detail Grup: Meja akan datang dan riwayat Meja Grup ini dari API.
 * @param grupId Id Grup.
 * @param bolehBuka Apakah pengguna boleh membuka Meja sekarang (berizin dan tidak dibekukan).
 */
export function MejaPanelApi({ grupId, bolehBuka }: { grupId: string; bolehBuka: boolean }) {
  const { accessToken } = useStudyPreview();
  const [hasil, setHasil] = useState<Muat<MejaGrupData>>();
  const [ulangan, setUlangan] = useState(0);

  // Muat saat Grup berganti dan saat tombol "Coba lagi" ditekan.
  useEffect(() => {
    const controller = new AbortController();
    daftarMejaGrupApi(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch(err => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, ulangan]);

  return (
    <>
      {/* Meja akan datang */}
      <section className="retro-panel" aria-labelledby="grup-meja-api-akan-datang">
        <h2 id="grup-meja-api-akan-datang" className="panel-title">Meja akan datang</h2>
        <div className={styles.panelBody}>
          {!hasil && <p role="status">Memuat Meja…</p>}
          {hasil && "gagal" in hasil && (
            <>
              <p className={styles.error} role="alert">{hasil.gagal}</p>
              <button type="button" className={styles.secondary} onClick={() => setUlangan(n => n + 1)}>Coba lagi</button>
            </>
          )}
          {hasil && "data" in hasil && (
            <DaftarMejaGrup
              items={hasil.data.akanDatang}
              kosong={bolehBuka ? "Belum ada Meja terjadwal. Buka Meja pertama untuk grup ini." : "Belum ada Meja terjadwal."}
            />
          )}
          {bolehBuka && <Link className={styles.primary} href={`/grup/${grupId}/meja/baru`}>+ Buka Meja</Link>}
        </div>
      </section>

      {/* Riwayat Meja: hanya tampil setelah data berhasil dimuat */}
      {hasil && "data" in hasil && (
        <section className="retro-panel" aria-labelledby="grup-meja-api-riwayat">
          <h2 id="grup-meja-api-riwayat" className="panel-title">Riwayat Meja</h2>
          <div className={styles.panelBody}>
            <DaftarMejaGrup items={hasil.data.riwayat} kosong="Belum ada Meja yang selesai." riwayat />
          </div>
        </section>
      )}
    </>
  );
}

/**
 * Daftar baris Meja yang bisa diklik.
 * @param items Meja yang ditampilkan.
 * @param kosong Teks saat daftar kosong.
 * @param riwayat true untuk Meja yang sudah berakhir: Meja selesai menuju halaman Review.
 */
function DaftarMejaGrup({ items, kosong, riwayat = false }: { items: MejaRingkas[]; kosong: string; riwayat?: boolean }) {
  if (items.length === 0) return <p>{kosong}</p>;
  return (
    <ul className={styles.stack}>
      {items.map(meja => {
        const mulai = new Date(meja.mulaiRencana);
        const tempat = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat.nama : meja.lokasi.area.label;
        // Meja yang sedang berjalan menampilkan aktivitas sekarang (misal "Quiz") supaya anggota tahu bisa langsung ikut.
        const status = meja.aktivitasSekarang && !riwayat
          ? `${labelStatusMeja[meja.status]} · ${labelAktivitas[meja.aktivitasSekarang]}`
          : labelStatusMeja[meja.status];
        // Review hanya ada untuk Meja yang selesai; Meja dibatalkan dibuka di halaman Meja biasa (berisi alasan batal).
        const href = meja.status === "selesai" ? `/meja/${meja.id}/review` : `/meja/${meja.id}`;
        return (
          <li key={meja.id}>
            <Link href={href} className={styles.recordLink}>
              <span className={styles.personIcon} aria-hidden="true">{riwayat ? "◷" : "▦"}</span>
              <span>
                <strong>{meja.mapel} · {meja.topik}</strong>
                <small>{formatTanggalMeja.format(mulai)} · {formatJamMeja.format(mulai)} WIB · {tempat}</small>
                <small>{status} · {meja.jumlahGabung} bergabung{!riwayat || meja.status === "selesai" ? ` · ${meja.jumlahHadir} hadir` : ""}</small>
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Format tanggal awal minggu leaderboard, misal "7 Des". */
const formatTanggalPeringkat = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

/** Label tindakan yang sudah diambil Owner, untuk laporan berstatus selesai. */
const labelTindakan: Record<NonNullable<LaporanGrup["tindakan"]>, string> = {
  abaikan: "Diabaikan",
  hapus_konten: "Konten dihapus",
  bekukan: "Pengguna dibekukan",
};

/** Daftar laporan satu tab: isi yang sudah dimuat + cursor halaman berikutnya. */
type HalamanLaporan = { data: LaporanGrup[]; nextCursor: string | null };

/**
 * Panel Moderasi untuk Owner dari API (ADR-0012): laporan anggota dan pembekuan yang masih berlaku.
 * Tindakan: abaikan, hapus konten (item Rak / batalkan Meja), atau bekukan penanggung jawab 3 hari.
 * Hapus konten dan bekukan meminta konfirmasi dulu.
 * @param grupId Id Grup (pengguna login pasti Owner; server juga mengecek).
 */
export function ModerasiPanelApi({ grupId }: { grupId: string }) {
  const { accessToken } = useStudyPreview();
  const tab = useSearchParams().get("statusLaporan") === "selesai" ? "selesai" : "baru";
  const [laporan, setLaporan] = useState<{ tab: "baru" | "selesai"; muat: Muat<HalamanLaporan> }>();
  const [pembekuan, setPembekuan] = useState<Muat<PembekuanGrup[]>>();
  const [ulangan, setUlangan] = useState(0);
  const [konfirmasi, setKonfirmasi] = useState<{ id: string; aksi: "hapus_konten" | "bekukan" } | null>(null);
  const [prosesId, setProsesId] = useState<string | null>(null);
  const [memuatLagi, setMemuatLagi] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  // Halaman pertama laporan dimuat ulang saat tab berganti, setelah tindakan, atau saat "Coba lagi".
  useEffect(() => {
    const controller = new AbortController();
    daftarLaporanGrupApi(grupId, tab, null, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setLaporan({ tab, muat: { data } }); })
      .catch(err => { if (!controller.signal.aborted) setLaporan({ tab, muat: { gagal: pesanGagalGrup(err) } }); });
    return () => controller.abort();
  }, [grupId, accessToken, tab, ulangan]);

  // Pembekuan aktif ikut dimuat ulang setelah tindakan (aksi bekukan menambah baris baru).
  useEffect(() => {
    const controller = new AbortController();
    daftarPembekuanGrup(grupId, { token: accessToken, signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setPembekuan({ data }); })
      .catch(err => { if (!controller.signal.aborted) setPembekuan({ gagal: pesanGagalGrup(err) }); });
    return () => controller.abort();
  }, [grupId, accessToken, ulangan]);

  // Data tab lama tidak ditampilkan sebagai isi tab baru selama memuat.
  const muat = laporan?.tab === tab ? laporan.muat : undefined;

  function setTab(statusLaporan: "baru" | "selesai") {
    const tujuan = new URLSearchParams(window.location.search);
    if (statusLaporan === "baru") tujuan.delete("statusLaporan");
    else tujuan.set("statusLaporan", statusLaporan);
    setKonfirmasi(null);
    window.history.replaceState(null, "", `?${tujuan}`);
  }

  /** Tambahkan halaman berikutnya ke daftar laporan tab ini. */
  async function muatLagi(cursor: string) {
    setMemuatLagi(true);
    setError("");
    try {
      const berikut = await daftarLaporanGrupApi(grupId, tab, cursor, { token: accessToken });
      setLaporan(current => current?.tab === tab && current.muat && "data" in current.muat
        ? { tab, muat: { data: { data: [...current.muat.data.data, ...berikut.data], nextCursor: berikut.nextCursor } } }
        : current);
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setMemuatLagi(false);
    }
  }

  /** Kirim tindakan Owner; setelah berhasil, laporan & pembekuan dimuat ulang dari server. */
  async function tindak(item: LaporanGrup, aksi: NonNullable<LaporanGrup["tindakan"]>) {
    setProsesId(item.id);
    setError("");
    setStatus("");
    try {
      const hasil = await tindakLaporanGrup(grupId, item.id, aksi, { token: accessToken });
      setKonfirmasi(null);
      setLaporan(undefined);
      setStatus(hasil
        ? `@${hasil.profil.username} dibekukan sampai ${formatPembekuan.format(new Date(hasil.sampai))} WIB.`
        : aksi === "abaikan" ? "Laporan diabaikan." : "Konten dihapus dan laporan ditutup.");
      setUlangan(n => n + 1);
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProsesId(null);
    }
  }

  /** Cabut semua pembekuan aktif satu pengguna di Grup ini. */
  async function cabut(item: PembekuanGrup) {
    setProsesId(item.id);
    setError("");
    setStatus("");
    try {
      await batalkanPembekuanGrup(grupId, item.profil.id, { token: accessToken });
      setStatus(`Pembekuan @${item.profil.username} dicabut.`);
      setUlangan(n => n + 1);
    } catch (err) {
      setError(pesanGagalGrup(err));
    } finally {
      setProsesId(null);
    }
  }

  return (
    <div className={styles.stack}>
      {/* Daftar laporan */}
      <section className="retro-panel" aria-labelledby="grup-laporan-api-title">
        <h2 id="grup-laporan-api-title" className="panel-title">Laporan Grup</h2>
        <div className={styles.panelBody}>
          <div className={styles.segmented} role="group" aria-label="Status laporan">
            <button type="button" aria-pressed={tab === "baru"} onClick={() => setTab("baru")}>Perlu ditinjau</button>
            <button type="button" aria-pressed={tab === "selesai"} onClick={() => setTab("selesai")}>Selesai</button>
          </div>
          {status && <p role="status" className={styles.feedback}>{status}</p>}
          {error && <p role="alert" className={styles.error}>{error}</p>}

          {!muat && <p role="status">Memuat laporan…</p>}
          {muat && "gagal" in muat && (
            <>
              <p className={styles.error} role="alert">{muat.gagal}</p>
              <button type="button" className={styles.secondary} onClick={() => setUlangan(n => n + 1)}>Coba lagi</button>
            </>
          )}
          {muat && "data" in muat && muat.data.data.length === 0 && (
            <p>{tab === "baru" ? "Tidak ada laporan yang perlu ditinjau." : "Belum ada laporan yang selesai."}</p>
          )}
          {muat && "data" in muat && muat.data.data.map(item => {
            const proses = prosesId === item.id;
            const sibuk = prosesId !== null || memuatLagi;
            return (
              <article key={item.id} className={styles.entry}>
                <h3>{item.targetLabel}</h3>
                <p>{labelAlasanLaporan(item.targetJenis, item.alasan)} · Pelapor @{item.pelapor.username} · Terlapor @{item.penanggungJawab.username}</p>
                {item.detail && <p>{item.detail}</p>}
                {item.tindakan ? <p className={styles.feedback}>{labelTindakan[item.tindakan]}</p>
                  : konfirmasi?.id === item.id ? (
                    /* Langkah konfirmasi untuk tindakan yang tidak bisa dibatalkan */
                    <>
                      <p>{konfirmasi.aksi === "bekukan"
                        ? `Bekukan @${item.penanggungJawab.username} selama ${PEMBEKUAN_HARI} hari di grup ini? Ia juga dikeluarkan dari Meja yang belum dimulai.`
                        : item.targetJenis === "meja" ? "Batalkan Meja yang dilaporkan? Peserta akan diberi kabar." : "Hapus materi ini dari Rak grup?"}</p>
                      <div className={styles.actions}>
                        <button type="button" className={styles.danger} disabled={sibuk} onClick={() => tindak(item, konfirmasi.aksi)}>
                          {proses ? "Memproses…" : "Konfirmasi tindakan"}
                        </button>
                        <button type="button" className={styles.secondary} disabled={sibuk} onClick={() => setKonfirmasi(null)}>Batal</button>
                      </div>
                    </>
                  ) : (
                    /* Pilihan tindakan; hapus konten hanya untuk laporan Meja / item Rak */
                    <div className={styles.actions}>
                      <button type="button" className={styles.secondary} disabled={sibuk} onClick={() => tindak(item, "abaikan")}>
                        {proses ? "Memproses…" : "Abaikan"}
                      </button>
                      {item.targetJenis !== "user" && (
                        <button type="button" className={styles.secondary} disabled={sibuk}
                          onClick={() => setKonfirmasi({ id: item.id, aksi: "hapus_konten" })}>
                          {item.targetJenis === "meja" ? "Batalkan Meja" : "Hapus materi"}
                        </button>
                      )}
                      <button type="button" className={styles.danger} disabled={sibuk}
                        onClick={() => setKonfirmasi({ id: item.id, aksi: "bekukan" })}>Bekukan {PEMBEKUAN_HARI} hari</button>
                    </div>
                  )}
              </article>
            );
          })}
          {muat && "data" in muat && muat.data.nextCursor && (
            <button type="button" className={styles.secondary} disabled={memuatLagi || prosesId !== null} onClick={() => muat.data.nextCursor && muatLagi(muat.data.nextCursor)}>
              {memuatLagi ? "Memuat…" : "Muat laporan lainnya"}
            </button>
          )}
        </div>
      </section>

      {/* Pembekuan yang masih berlaku */}
      <section className="retro-panel" aria-labelledby="grup-beku-api-title">
        <h2 id="grup-beku-api-title" className="panel-title">Pembekuan aktif</h2>
        <div className={styles.panelBody}>
          {!pembekuan && <p role="status">Memuat pembekuan…</p>}
          {pembekuan && "gagal" in pembekuan && <p className={styles.error} role="alert">{pembekuan.gagal}</p>}
          {pembekuan && "data" in pembekuan && pembekuan.data.length === 0 && <p>Belum ada anggota yang dibekukan.</p>}
          {pembekuan && "data" in pembekuan && pembekuan.data.map(item => (
            <article key={item.id} className={styles.entry}>
              <h3>{item.profil.nama}</h3>
              <p>@{item.profil.username} · sampai {formatPembekuan.format(new Date(item.sampai))} WIB</p>
              <button type="button" className={styles.secondary} disabled={prosesId !== null || memuatLagi} onClick={() => cabut(item)}>
                {prosesId === item.id ? "Memproses…" : "Cabut pembekuan"}
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

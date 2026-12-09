"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { z } from "zod";
import { PEMBEKUAN_HARI, type LaporanUntukOwner, type TindakLaporanBody } from "@/contracts/moderasi";
import { Username } from "@/contracts/akun";
import { akunContoh, anggotaContoh, profilPublikContoh, type GrupPreviewData, type PermintaanGrup } from "./group-data";
import { LaporkanTarget, labelAlasan } from "./moderasi-actions";
import { formatPembekuan, useGrupPreview } from "./grup-preview-store";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { batalkanMejaOlehOwnerContoh, keluarkanPesertaTerjadwal, mejaBerakhir } from "../../_meja/jalankan-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import styles from "./group.module.css";

export type UpdateGrup = (update: (group: GrupPreviewData) => GrupPreviewData) => void;
type Tindakan = z.infer<typeof TindakLaporanBody>["aksi"];

export function AnggotaPanel({ group, onUpdate }: { group: GrupPreviewData; onUpdate: UpdateGrup }) {
  const owner = group.detail.saya.peran === "owner";
  const { diblokir } = useGrupPreview();
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [hapusId, setHapusId] = useState<string | null>(null);
  const waktu = useWaktuMeja();
  const anggotaDibekukan = new Set(owner
    ? group.pembekuan.filter(item => Date.parse(item.sampai) > waktu).map(item => item.profil.id)
    : []);

  function tambah(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const username = Username.safeParse(String(new FormData(form).get("username") ?? "").trim());
    if (!username.success) {
      setError("Isi nama pengguna 3–20 karakter dengan huruf kecil, angka, titik, atau garis bawah.");
      return;
    }
    if (group.anggota.some(item => item.profil.username === username.data)) {
      setError("Pengguna ini sudah menjadi anggota.");
      return;
    }
    const anggota = anggotaContoh({ id: crypto.randomUUID(), username: username.data, nama: username.data });
    onUpdate(current => ({
      ...current,
      anggota: [...current.anggota, anggota],
      detail: { ...current.detail, jumlahAnggota: current.anggota.length + 1 },
    }));
    form.reset();
    setError("");
    setStatus("Anggota contoh ditambahkan.");
  }

  function hapus(id: string) {
    onUpdate(current => {
      const anggota = current.anggota.filter(item => item.profil.id !== id || item.peran === "owner");
      return { ...current, anggota, detail: { ...current.detail, jumlahAnggota: anggota.length } };
    });
    setHapusId(null);
    setStatus("Anggota dikeluarkan dari grup contoh.");
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-anggota-title">
      <h2 id="grup-anggota-title" className="panel-title">Anggota</h2>
      <div className={styles.panelBody}>
        {owner && (
          <form className={styles.inlineForm} method="post" onSubmit={tambah}>
            <label className={styles.field}>Tambah dengan nama pengguna
              <input name="username" placeholder="contoh: alya" autoCapitalize="none" required maxLength={20} />
            </label>
            <button type="submit" className={styles.primary}>Tambah anggota</button>
          </form>
        )}
        {error && <p role="alert" className={styles.error}>{error}</p>}
        {status && <p role="status" className={styles.feedback}>{status}</p>}
        <ul className={styles.stack}>
          {group.anggota.map(({ profil, peran, bolehBukaMeja }) => (
            <li key={profil.id} className={styles.entry}>
              <div className={styles.entryHeader}>
                <span className={styles.personIcon} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
                <div>
                  <h3>
                    {profil.id === akunContoh.id ? (
                      <Link className={styles.profileLink} href="/profil">{profil.nama}</Link>
                    ) : !diblokir.includes(profil.id) && profilPublikContoh.some(item => item.username === profil.username) ? (
                      <Link className={styles.profileLink} href={`/profil/${profil.username}`}>{profil.nama}</Link>
                    ) : profil.nama}
                  </h3>
                  <p>@{profil.username} · {peran === "owner" ? "Pemilik" : "Anggota"}</p>
                  {anggotaDibekukan.has(profil.id) && <span className={styles.frozenBadge}>Sedang dibekukan</span>}
                </div>
              </div>
              <p>{anggotaDibekukan.has(profil.id) ? "Akses Meja ditangguhkan" : bolehBukaMeja ? "Dapat membuka Meja" : "Belum memiliki izin untuk membuka Meja"}</p>
              <div className={`${styles.actions} ${styles.memberActions}`} role="group" aria-label={`Tindakan untuk ${profil.nama}`}>
                {!owner && peran !== "owner" && profil.id !== akunContoh.id && (
                  <LaporkanTarget grupId={group.detail.id} target={{
                    targetJenis: "user", targetId: profil.id, targetLabel: profil.nama, penanggungJawab: profil,
                  }} />
                )}
                {owner && peran !== "owner" && (
                  hapusId === profil.id ? (
                    <div className={`${styles.actions} ${styles.memberConfirmation}`}>
                      <button type="button" className={styles.danger} onClick={() => hapus(profil.id)}>Ya, keluarkan {profil.nama}</button>
                      <button type="button" className={styles.secondary} onClick={() => setHapusId(null)}>Batal</button>
                    </div>
                  ) : (
                    <>
                      <button type="button" className={styles.secondary} aria-pressed={bolehBukaMeja}
                        aria-label={`Izin buka Meja untuk ${profil.nama}`}
                        onClick={() => {
                          onUpdate(current => ({
                            ...current,
                            anggota: current.anggota.map(item => item.profil.id === profil.id
                              ? { ...item, bolehBukaMeja: !item.bolehBukaMeja }
                              : item),
                          }));
                          setStatus(bolehBukaMeja ? "Izin pemandu dicabut." : "Izin pemandu diberikan.");
                        }}>{bolehBukaMeja ? "Cabut izin pemandu" : "Beri izin pemandu"}</button>
                      <button type="button" className={styles.danger} aria-label={`Keluarkan ${profil.nama}`} onClick={() => setHapusId(profil.id)}>Keluarkan</button>
                    </>
                  )
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PermintaanPanel({ group, onUpdate }: { group: GrupPreviewData; onUpdate: UpdateGrup }) {
  function putuskan(item: PermintaanGrup, status: "diterima" | "ditolak") {
    onUpdate(current => {
      const diterima = status === "diterima" && !current.anggota.some(anggota => anggota.profil.id === item.profil.id);
      const anggota = diterima ? [...current.anggota, anggotaContoh(item.profil)] : current.anggota;
      return {
        ...current,
        anggota,
        detail: { ...current.detail, jumlahAnggota: anggota.length },
        permintaan: current.permintaan.map(request => request.id === item.id ? { ...request, status } : request),
      };
    });
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-permintaan-title">
      <h2 id="grup-permintaan-title" className="panel-title">Permintaan bergabung</h2>
      <div className={styles.panelBody}>
        {!group.permintaan.length && <p>Belum ada permintaan bergabung.</p>}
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
                <button type="button" className={styles.primary} aria-label={`Setujui ${item.profil.nama}`} onClick={() => putuskan(item, "diterima")}>Setujui</button>
                <button type="button" className={styles.secondary} aria-label={`Tolak ${item.profil.nama}`} onClick={() => putuskan(item, "ditolak")}>Tolak</button>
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

export function ModerasiPanel({ group, onUpdate }: { group: GrupPreviewData; onUpdate: UpdateGrup }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const waktu = useWaktuMeja();
  const [konfirmasi, setKonfirmasi] = useState<{ id: string; aksi: Tindakan } | null>(null);
  const [status, setStatus] = useState("");
  const [lihatSelesai, setLihatSelesai] = useState(false);
  const grupId = group.detail.id;
  const pembekuanAktif = group.pembekuan.filter(item => Date.parse(item.sampai) > waktu);
  const laporanTerlihat = group.laporan.filter(item => (item.status === "selesai") === lihatSelesai)
    .sort((a, b) => b.dibuatAt.localeCompare(a.dibuatAt));

  function mejaLaporan(item: LaporanUntukOwner) {
    if (item.targetJenis !== "meja") return undefined;
    return semuaMeja.find(meja => meja.detail.id === item.targetId && meja.grup.id === grupId && !mejaBerakhir(meja.detail.status));
  }

  function bisaHapus(item: LaporanUntukOwner) {
    return item.targetJenis === "rak_item" ? group.rak.some(materi => materi.id === item.targetId) : Boolean(mejaLaporan(item));
  }

  function tindak(laporan: LaporanUntukOwner, aksi: Tindakan) {
    if (group.detail.saya.peran !== "owner" || laporan.status === "selesai") return;
    if (aksi === "hapus_konten" && !bisaHapus(laporan)) return;
    if (aksi === "bekukan" && laporan.penanggungJawab.id === group.detail.owner.id) return;
    const sekarang = new Date();
    const pembekuan = {
      id: crypto.randomUUID(),
      profil: laporan.penanggungJawab,
      sampai: new Date(sekarang.getTime() + PEMBEKUAN_HARI * 86_400_000).toISOString(),
      laporanId: laporan.id,
      dibuatAt: sekarang.toISOString(),
    };

    const meja = aksi === "hapus_konten" ? mejaLaporan(laporan) : undefined;
    if (meja) {
      const notifikasiId = crypto.randomUUID();
      ubahMeja(meja.detail.id, current => batalkanMejaOlehOwnerContoh(current, "Meja dibatalkan oleh pemilik Grup setelah peninjauan laporan.", sekarang, notifikasiId));
    }
    if (aksi === "bekukan") {
      for (const item of semuaMeja.filter(item => item.grup.id === grupId && item.detail.status === "terjadwal")) {
        ubahMeja(item.detail.id, current => keluarkanPesertaTerjadwal(current, laporan.penanggungJawab.id));
      }
    }
    onUpdate(current => ({
      ...current,
      laporan: current.laporan.map(item => {
        const penggunaSama = aksi === "bekukan" && item.targetJenis === "user" && item.targetId === pembekuan.profil.id;
        return item.status !== "selesai" && (item.id === laporan.id || penggunaSama)
          ? { ...item, tindakan: aksi, status: "selesai" }
          : item;
      }),
      rak: aksi === "hapus_konten" && laporan.targetJenis === "rak_item" ? current.rak.filter(item => item.id !== laporan.targetId) : current.rak,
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
          <div className={styles.segmented} role="group" aria-label="Status laporan">
            <button type="button" aria-pressed={!lihatSelesai} onClick={() => { setLihatSelesai(false); setKonfirmasi(null); }}>Perlu ditinjau</button>
            <button type="button" aria-pressed={lihatSelesai} onClick={() => { setLihatSelesai(true); setKonfirmasi(null); }}>Selesai</button>
          </div>
          {status && <p role="status" className={styles.feedback}>{status}</p>}
          {!laporanTerlihat.length && <p>{lihatSelesai ? "Belum ada laporan yang selesai." : "Tidak ada laporan yang perlu ditinjau."}</p>}
          {laporanTerlihat.map(item => (
            <article key={item.id} className={styles.entry}>
              <h3>{item.targetLabel}</h3>
              <p>{labelAlasan[item.alasan]} · Pelapor @{item.pelapor.username}</p>
              {item.detail && <p>{item.detail}</p>}
              {item.tindakan ? <p className={styles.feedback}>{tindakanLabel[item.tindakan]}</p> : (
                konfirmasi?.id === item.id ? (
                  <>
                    <p>{konfirmasi.aksi === "bekukan"
                      ? `Bekukan @${item.penanggungJawab.username} selama ${PEMBEKUAN_HARI} hari di grup ini?`
                      : item.targetJenis === "meja" ? "Batalkan Meja yang dilaporkan?" : "Hapus materi ini dari Rak grup?"}</p>
                    <div className={styles.actions}>
                      <button type="button" className={styles.danger} onClick={() => tindak(item, konfirmasi.aksi)}>Konfirmasi tindakan</button>
                      <button type="button" className={styles.secondary} onClick={() => setKonfirmasi(null)}>Batal</button>
                    </div>
                  </>
                ) : (
                  <div className={styles.actions}>
                    <button type="button" className={styles.secondary} onClick={() => tindak(item, "abaikan")}>Abaikan</button>
                    {bisaHapus(item) && <button type="button" className={styles.secondary}
                      onClick={() => setKonfirmasi({ id: item.id, aksi: "hapus_konten" })}>Hapus konten</button>}
                    {item.penanggungJawab.id !== group.detail.owner.id &&
                      <button type="button" className={styles.danger} onClick={() => setKonfirmasi({ id: item.id, aksi: "bekukan" })}>Bekukan {PEMBEKUAN_HARI} hari</button>}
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
          {!pembekuanAktif.length && <p>Belum ada anggota yang dibekukan.</p>}
          {pembekuanAktif.map(item => (
            <article key={item.id} className={styles.entry}>
              <h3>{item.profil.nama}</h3>
              <p>Sampai {formatPembekuan.format(new Date(item.sampai))} WIB</p>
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

export function UndanganPanel({ kode, onOpen }: { kode: string; onOpen: () => void }) {
  const [status, setStatus] = useState("");
  const path = `/grup?undangan=${encodeURIComponent(kode)}`;
  async function salin(link: boolean) {
    const nilai = link ? new URL(path, window.location.origin).href : kode;
    try {
      await navigator.clipboard.writeText(nilai);
      setStatus(`${link ? "Tautan" : "Kode"} undangan disalin.`);
    } catch {
      setStatus(link ? nilai : "Pilih kode di atas untuk menyalinnya.");
    }
  }
  return (
    <section className="retro-panel" aria-labelledby="grup-undangan-title">
      <h2 id="grup-undangan-title" className="panel-title">Undang teman</h2>
      <div className={styles.panelBody}>
        <label className={styles.field}>Kode undangan
          <input readOnly value={kode} onFocus={event => event.currentTarget.select()} />
        </label>
        <p>Bagikan tautan undangan atau berikan kode untuk diisi di halaman Grup.</p>
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={() => salin(true)}>Salin tautan</button>
          <button type="button" className={styles.secondary} onClick={() => salin(false)}>Salin kode</button>
          <Link className={styles.inline} href={path} onNavigate={onOpen}>Buka tautan undangan</Link>
        </div>
        {status && <p role="status" className={styles.feedback}>{status}</p>}
      </div>
    </section>
  );
}

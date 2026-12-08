"use client";
// Layar Grup (Dev 2), Client Component: daftar, detail, buat/edit, gabung, dan panel Owner. Data dari /api/groups.

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { z } from "zod";
import { BuatGrupBody, GabungKodeBody, PermintaanBody, type GrupDetail } from "@/contracts/grup";
import { formatJamMeja, formatTanggalMeja } from "../../_meja/jadwal-meja";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { mejaBerakhir } from "../../_meja/jalankan-meja";
import { BukaMejaForm, MejaTerbit } from "./buka-meja-form";
import {
  buatGrup, gabungDenganKode, gabungGrup, keluarDariGrup, kirimPermintaan, muatDataGrup, muatGrupSaya, ubahGrup,
  type Hasil,
} from "./group-api";
import { LeaderboardPanel, RakPanel } from "./group-content-panels";
import { visibilitasLabel, type GrupPreviewData } from "./group-data";
import {
  AnggotaPanel, ModerasiPanel, PermintaanPanel, UndanganPanel, type MuatUlangGrup, type UpdateGrup,
} from "./group-owner-panels";
import styles from "./group.module.css";

type InputGrup = z.infer<typeof BuatGrupBody>;
type Panel = "meja" | "rak" | "leaderboard" | "anggota" | "permintaan" | "moderasi" | "undangan";
type View =
  | { layar: "daftar" | "buat" }
  | { layar: "detail"; id: string; panel: Panel }
  | { layar: "minta" | "edit" | "buka-meja"; id: string }
  | { layar: "meja-terbit"; id: string; mejaId: string };

const memberPanels: { id: Panel; label: string }[] = [
  { id: "meja", label: "Meja" },
  { id: "rak", label: "Rak" },
  { id: "leaderboard", label: "Leaderboard" },
  { id: "anggota", label: "Anggota" },
];

function KartuGrup({ detail, onOpen }: { detail: GrupDetail; onOpen: () => void }) {
  const owned = detail.saya.peran === "owner";
  return (
    <button type="button" className={styles.groupRow} onClick={onOpen}>
      <span className={`${styles.groupIcon} ${detail.visibilitas === "privat" ? styles.privateIcon : ""}`} aria-hidden="true">
        {detail.nama.charAt(0)}
      </span>
      <span>
        <strong>{detail.nama}</strong>
        <small>{visibilitasLabel(detail.visibilitas)} · {detail.jumlahAnggota} anggota · {owned ? "Kamu Owner" : `Owner @${detail.owner.username}`}</small>
        {detail.saya.permintaanPending && <small className={styles.pendingText}>Permintaan menunggu</small>}
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );
}

/**
 * Form gabung Grup dengan kode undangan.
 * @param onJoin kirim kode ke server; mengembalikan pesan error, atau null jika berhasil.
 */
function FormKode({ onJoin }: { onJoin: (kode: string) => Promise<string | null> }) {
  const [error, setError] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    // Kode dibuat server dengan huruf kapital, jadi input dinormalkan ke kapital.
    const result = GabungKodeBody.safeParse({ code: String(fields.get("kode") ?? "").trim().toUpperCase() });
    if (!result.success) {
      setError("Kode undangan berisi 6–32 karakter.");
      return;
    }
    setSibuk(true);
    const galat = await onJoin(result.data.code);
    setSibuk(false);
    if (galat) setError(galat);
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-gabung-kode-title">
      <h2 id="grup-gabung-kode-title" className="panel-title">Gabung dengan kode</h2>
      <form className={styles.panelBody} method="post" onSubmit={submit}>
        <label className={styles.field}>Kode undangan<input name="kode" placeholder="UTBK-CONTOH" maxLength={32} required onChange={() => setError("")} /></label>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.primary} type="submit" disabled={sibuk}>Gabung dengan kode</button>
      </form>
    </section>
  );
}

/**
 * Daftar Grup yang saya ikuti, akses cepat Owner, dan form gabung dengan kode.
 * @param groups Grup yang sudah dimuat dari API.
 * @param pesan teks status daftar (sedang memuat / error / belum login); kosong jika siap.
 */
function DaftarGrup({ groups, pesan, onOpen, onCreate, onJoinCode }: {
  groups: GrupPreviewData[];
  pesan: string;
  onOpen: (id: string, panel?: Panel) => void;
  onCreate: () => void;
  onJoinCode: (kode: string) => Promise<string | null>;
}) {
  const mine = groups.filter(group => group.detail.saya.isAnggota);
  // TODO(keputusan tim): belum ada endpoint daftar semua Grup (api.md hanya `?mine=1`; penemuan lewat
  // peta/daftar Meja milik Dev 4), jadi bagian "Temukan grup" dikosongkan.
  const discover: GrupPreviewData[] = [];
  const owned = mine.filter(group => group.detail.saya.peran === "owner");
  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Grup belajar</h1>
          <p>Temukan grup belajar dan atur sesi bareng.</p>
        </div>
        <button type="button" className={styles.primary} onClick={onCreate}>+ Buat grup</button>
      </header>
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section aria-labelledby="grup-saya-title" className={styles.sectionStack}>
            <h2 id="grup-saya-title" className={styles.sectionTitle}>Grupmu</h2>
            {pesan && <p className={styles.notice} role="status">{pesan}</p>}
            {!pesan && !mine.length && <p className={styles.notice}>Kamu belum bergabung dengan grup.</p>}
            {mine.map(({ detail }) => <KartuGrup key={detail.id} detail={detail} onOpen={() => onOpen(detail.id)} />)}
          </section>
          <section aria-labelledby="grup-temukan-title" className={styles.sectionStack}>
            <h2 id="grup-temukan-title" className={styles.sectionTitle}>Temukan grup</h2>
            {!discover.length && <p className={styles.notice}>Belum ada grup lain untuk ditampilkan.</p>}
            {discover.map(({ detail }) => <KartuGrup key={detail.id} detail={detail} onOpen={() => onOpen(detail.id)} />)}
          </section>
        </div>
        <aside className={styles.stack} aria-label="Akses cepat Grup">
          {owned.length > 0 && (
            <section className="retro-panel" aria-labelledby="grup-akses-owner-title">
              <h2 id="grup-akses-owner-title" className="panel-title">Akses Owner</h2>
              <div className={styles.panelBody}>
                {owned.map(item => {
                  const pending = item.permintaan.filter(request => request.status === "pending").length;
                  return (
                    <div key={item.detail.id} className={styles.entry}>
                      <button type="button" className={styles.recordLink} onClick={() => onOpen(item.detail.id)}>
                        <span className={styles.personIcon} aria-hidden="true">▦</span>
                        <span><strong>Kelola {item.detail.nama}</strong><small>Anggota, Rak, dan pengaturan</small></span>
                        <span aria-hidden="true">›</span>
                      </button>
                      {pending > 0 && (
                        <button type="button" className={styles.inline} onClick={() => onOpen(item.detail.id, "permintaan")}>
                          {pending} permintaan gabung
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <FormKode onJoin={onJoinCode} />
        </aside>
      </div>
    </>
  );
}

/**
 * Form buat Grup baru, atau edit info Grup jika `detail` diisi.
 * @param onSave kirim ke server; mengembalikan pesan error, atau null jika berhasil.
 */
function FormGrup({ detail, onSave, onBack }: {
  detail?: GrupDetail;
  onSave: (input: InputGrup) => Promise<string | null>;
  onBack: () => void;
}) {
  const [visibilitas, setVisibilitas] = useState<GrupDetail["visibilitas"]>(detail?.visibilitas ?? "publik");
  const [error, setError] = useState("");
  const [sibuk, setSibuk] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    setSibuk(true);
    const galat = await onSave(hasil.data);
    setSibuk(false);
    if (galat) setError(galat);
  }

  return (
    <div className={styles.narrow}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali</button>
      <h1 className="page-title">{detail ? "Pengaturan grup" : "Buat grup"}</h1>
      <section className="retro-panel" aria-labelledby="grup-form-title">
        <h2 id="grup-form-title" className="panel-title">{detail ? "Edit info grup" : "Info grup baru"}</h2>
        <form className={styles.panelBody} method="post" onSubmit={submit}>
          <label className={styles.field}>Nama grup
            <input name="nama" defaultValue={detail?.nama} placeholder="Klub Belajar UI" required minLength={3} maxLength={60} />
          </label>
          <label className={styles.field}>Deskripsi (opsional)
            <textarea name="deskripsi" defaultValue={detail?.deskripsi ?? ""} placeholder="Ceritakan kegiatan grup ini." rows={4} maxLength={300} />
          </label>
          <fieldset className={styles.field}>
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
          <p className={styles.tip}>{visibilitas === "publik" ? "Pengunjung bisa langsung bergabung." : "Pengunjung perlu mengirim permintaan atau memakai kode undangan."}</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={sibuk}>{detail ? "Simpan perubahan" : "Buat grup"}</button>
            <button type="button" className={styles.secondary} onClick={onBack}>Batal</button>
          </div>
        </form>
      </section>
    </div>
  );
}

/**
 * Form permintaan gabung Grup privat.
 * @param onSend kirim pesan ke server; mengembalikan pesan error, atau null jika berhasil.
 */
function FormPermintaan({ group, onSend, onBack }: {
  group: GrupDetail;
  onSend: (pesan: string) => Promise<string | null>;
  onBack: () => void;
}) {
  const [error, setError] = useState("");
  const [sibuk, setSibuk] = useState(false);
  return (
    <div className={styles.narrow}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke grup</button>
      <h1 className="page-title">Minta gabung</h1>
      <section className="retro-panel" aria-labelledby="grup-minta-title">
        <h2 id="grup-minta-title" className="panel-title">{group.nama}</h2>
        <form className={styles.panelBody} method="post" onSubmit={async (event) => {
          event.preventDefault();
          const pesan = String(new FormData(event.currentTarget).get("pesan") ?? "").trim();
          if (!PermintaanBody.safeParse({ pesan }).success) {
            setError("Tulis pesan singkat untuk Owner.");
            return;
          }
          setSibuk(true);
          const galat = await onSend(pesan);
          setSibuk(false);
          if (galat) setError(galat);
        }}>
          <label className={styles.field}>Pesan untuk Owner
            <textarea name="pesan" rows={5} maxLength={300} placeholder="Halo! Aku ingin ikut belajar bareng." required />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.primary} type="submit" disabled={sibuk}>Kirim permintaan</button>
        </form>
      </section>
    </div>
  );
}

function AgendaPanel({ group, riwayat = false }: { group: GrupPreviewData; riwayat?: boolean }) {
  const { semuaMeja, mejaTerbit } = useMejaPreview();
  const sumber = riwayat ? semuaMeja : mejaTerbit;
  const agendaBaru = sumber.filter((item) => item.grup.id === group.detail.id && mejaBerakhir(item.detail.status) === riwayat).map(({ detail }) => {
    const mulai = new Date(detail.mulaiRencana);
    return {
      mejaId: detail.id,
      judul: detail.topik,
      waktu: `${formatTanggalMeja.format(mulai)} · ${formatJamMeja.format(mulai)} WIB${riwayat ? ` · ${detail.status === "selesai" ? "Selesai" : "Dibatalkan"}` : ""}`,
      tempat: detail.lokasi.tingkat === "persis" ? detail.lokasi.tempat.nama : detail.lokasi.area.label,
    };
  });
  const items = [...agendaBaru, ...(riwayat ? group.riwayat : group.agenda)];
  const id = riwayat ? "grup-meja-riwayat" : "grup-meja-akan-datang";
  return (
    <section className="retro-panel" aria-labelledby={id}>
      <h2 id={id} className="panel-title">{riwayat ? "Riwayat Meja" : "Meja akan datang"}</h2>
      <ul className={styles.panelBody}>
        {!items.length && <li>Belum ada Meja {riwayat ? "yang selesai" : "terjadwal"}.</li>}
        {items.map((item) => {
          const isi = (
            <>
              <span className={styles.personIcon} aria-hidden="true">{riwayat ? "◷" : "▦"}</span>
              <span><strong>{item.judul}</strong><small>{item.waktu} · {item.tempat}</small></span>
            </>
          );
          if (!item.mejaId) return <li key={`${item.judul}-${item.waktu}`} className={styles.recordLink}>{isi}</li>;
          return (
            <li key={item.mejaId}>
              <Link href={`/meja/${item.mejaId}${riwayat ? "/review" : ""}`} className={styles.recordLink}>
                {isi}
                <span aria-hidden="true">→</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function HeroGrup({ detail }: { detail: GrupDetail }) {
  const privateVisitor = detail.visibilitas === "privat" && !detail.saya.isAnggota;
  return (
    <header className={`${styles.hero} ${privateVisitor ? styles.heroPrivate : ""}`}>
      {!privateVisitor && (
        <div className={styles.banner} aria-hidden="true">
          <div className={styles.bannerDesk}><span /><span /><span /></div>
        </div>
      )}
      <div className={styles.heroCopy}>
        <div className={styles.badges}>
          <span>{visibilitasLabel(detail.visibilitas)}</span>
          {detail.saya.peran && <span>{detail.saya.peran === "owner" ? "Owner" : "Anggota"}</span>}
        </div>
        <h1>{detail.nama}</h1>
        <p>{detail.jumlahAnggota} anggota · Owner @{detail.owner.username}</p>
        {detail.deskripsi && <p>{detail.deskripsi}</p>}
      </div>
    </header>
  );
}

/**
 * Halaman detail satu Grup: hero, panel anggota/Owner, dan tombol gabung untuk non-anggota.
 * @param sibuk true selama aksi gabung/keluar berjalan; tombolnya dinonaktifkan.
 * @param onRefresh ambil ulang data Grup dari server (dipakai panel anggota & permintaan).
 * @param onUpdate ubah state lokal untuk panel yang belum punya API (Rak, Moderasi).
 */
function DetailGrup({ group, panel, status, sibuk, onPanel, onBack, onJoin, onRequest, onEdit, onLeave, onBukaMeja, onRefresh, onUpdate }: {
  group: GrupPreviewData;
  panel: Panel;
  status: string;
  sibuk: boolean;
  onPanel: (panel: Panel) => void;
  onBack: () => void;
  onJoin: () => void;
  onRequest: () => void;
  onEdit: () => void;
  onLeave: () => void;
  onBukaMeja: () => void;
  onRefresh: MuatUlangGrup;
  onUpdate: UpdateGrup;
}) {
  const { detail } = group;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const isOwner = detail.saya.peran === "owner";
  const pending = group.permintaan.filter(item => item.status === "pending").length;
  const reports = group.laporan.filter(item => item.status !== "selesai").length;

  return (
    <>
      <button type="button" className={styles.back} onClick={onBack}>← Daftar grup</button>
      <HeroGrup detail={detail} />
      {status && <p className={styles.notice} role="status">{status}</p>}
      {detail.saya.isAnggota ? (
        <div className={styles.columns}>
          <div className={styles.stack}>
            <div className={styles.segmented} role="group" aria-label="Bagian Grup">
              {memberPanels.map(item => (
                <button key={item.id} type="button" aria-pressed={panel === item.id} onClick={() => onPanel(item.id)}>{item.label}</button>
              ))}
            </div>
            {panel === "meja" && <><AgendaPanel group={group} /><AgendaPanel group={group} riwayat /></>}
            {panel === "rak" && <RakPanel group={group} onUpdate={onUpdate} />}
            {panel === "leaderboard" && <LeaderboardPanel group={group} />}
            {panel === "anggota" && <AnggotaPanel group={group} onRefresh={onRefresh} />}
            {isOwner && panel === "permintaan" && <PermintaanPanel group={group} onRefresh={onRefresh} />}
            {isOwner && panel === "moderasi" && <ModerasiPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "undangan" && detail.inviteCode && <UndanganPanel kode={detail.inviteCode} />}
          </div>
          <aside className={styles.stack} aria-label="Akses grup saya">
            {detail.saya.bolehBukaMeja && !detail.saya.dibekukanSampai && (
              <section className="retro-panel" aria-labelledby="grup-akses-meja-title">
                <h2 id="grup-akses-meja-title" className="panel-title">Akses Host</h2>
                <div className={styles.panelBody}>
                  <p>Kamu punya izin membuka Meja di grup ini.</p>
                  <button type="button" className={styles.primary} onClick={onBukaMeja}>+ Buka Meja</button>
                </div>
              </section>
            )}
            {isOwner ? (
              <section className="retro-panel" aria-labelledby="grup-owner-title">
                <h2 id="grup-owner-title" className="panel-title">Panel Owner</h2>
                <div className={styles.panelBody}>
                  <button className={styles.secondary} type="button" aria-pressed={panel === "permintaan"} onClick={() => onPanel("permintaan")}>Permintaan gabung ({pending})</button>
                  <button className={styles.secondary} type="button" aria-pressed={panel === "moderasi"} onClick={() => onPanel("moderasi")}>Moderasi ({reports})</button>
                  <button className={styles.secondary} type="button" aria-pressed={panel === "undangan"} onClick={() => onPanel("undangan")}>Undang teman</button>
                  <button className={styles.secondary} type="button" onClick={onEdit}>Pengaturan grup</button>
                </div>
              </section>
            ) : (
              <section className="retro-panel" aria-labelledby="grup-saya-membership-title">
                <h2 id="grup-saya-membership-title" className="panel-title">Keanggotaan saya</h2>
                <div className={styles.panelBody}>
                  <p>Kamu bisa melihat agenda, Rak, dan daftar anggota grup ini.</p>
                  {confirmLeave ? <div className={styles.actions}>
                    <button type="button" className={styles.danger} disabled={sibuk} onClick={() => { setConfirmLeave(false); onLeave(); }}>Ya, keluar</button>
                    <button type="button" className={styles.secondary} onClick={() => setConfirmLeave(false)}>Batal</button>
                  </div> : <button type="button" className={styles.secondary} onClick={() => setConfirmLeave(true)}>Keluar dari grup</button>}
                </div>
              </section>
            )}
          </aside>
        </div>
      ) : (
        <div className={styles.columns}>
          <section className="retro-panel" aria-labelledby="grup-bergabung-title">
            <h2 id="grup-bergabung-title" className="panel-title">{detail.visibilitas === "publik" ? "Gabung langsung" : "Akses anggota"}</h2>
            <div className={styles.panelBody}>
              <p>{detail.visibilitas === "publik" ? "Gabung untuk membuka Rak, leaderboard, dan daftar anggota." : "Kirim perkenalan singkat agar Owner dapat meninjau permintaanmu."}</p>
              {detail.saya.permintaanPending ? <p className={styles.feedback} role="status">Permintaan terkirim · Menunggu Owner</p> : (
                <button type="button" className={styles.primary} disabled={sibuk} onClick={detail.visibilitas === "publik" ? onJoin : onRequest}>
                  {detail.visibilitas === "publik" ? "Gabung grup" : "Minta gabung"}
                </button>
              )}
            </div>
          </section>
          {detail.visibilitas === "publik" && <AgendaPanel group={group} />}
        </div>
      )}
    </>
  );
}

/** Status pemuatan daftar Grup saya. */
type StatusDaftar = { tahap: "memuat" } | { tahap: "gagal"; pesan: string } | { tahap: "siap" };

/**
 * Layar Grup. Menyimpan Grup yang sudah dimuat dari API di state `groups` (cache per id),
 * dan mengambil ulang data dari server setiap kali sebuah aksi berhasil.
 * TODO(keputusan tim): layar memakai state internal, belum ada URL per Grup, jadi Grup yang belum
 * diikuti (misal dari halaman Meja) belum bisa dibuka langsung.
 */
export function GrupPreview() {
  const { mejaTerbit, terbitkanMeja } = useMejaPreview();
  const [groups, setGroups] = useState<GrupPreviewData[]>([]);
  const [statusDaftar, setStatusDaftar] = useState<StatusDaftar>({ tahap: "memuat" });
  const [view, setView] = useState<View>({ layar: "daftar" });
  const [status, setStatus] = useState("");
  // Pesan error saat detail Grup yang dibuka gagal dimuat.
  const [galatDetail, setGalatDetail] = useState("");
  const [sibuk, setSibuk] = useState(false);

  // Muat Grup saya sekali saat layar dibuka. `batal` mencegah setState setelah komponen dilepas.
  useEffect(() => {
    let batal = false;
    muatGrupSaya().then(hasil => {
      if (batal) return;
      if (hasil.ok) {
        setGroups(hasil.data);
        setStatusDaftar({ tahap: "siap" });
      } else {
        setStatusDaftar({ tahap: "gagal", pesan: hasil.message });
      }
    });
    return () => { batal = true; };
  }, []);

  /**
   * Ambil ulang satu Grup dari server dan simpan ke cache (ganti jika sudah ada, tambah jika belum).
   * Dipakai setelah setiap aksi supaya tampilan selalu sama dengan data server.
   * @returns pesan error, atau null jika berhasil.
   */
  async function muatUlangGrup(id: string): Promise<string | null> {
    const hasil = await muatDataGrup(id);
    if (!hasil.ok) return hasil.message;
    setGroups(current => current.some(item => item.detail.id === id)
      ? current.map(item => item.detail.id === id ? hasil.data : item)
      : [...current, hasil.data]);
    return null;
  }

  function show(next: View) {
    setView(next);
    window.scrollTo(0, 0);
  }

  /** Pindah ke detail Grup yang datanya sudah ada di cache (tanpa memuat ulang). */
  function open(id: string, panel: Panel = "meja") {
    setStatus("");
    show({ layar: "detail", id, panel });
  }

  /** Buka detail Grup dari daftar dan muat data terbarunya dari server. */
  async function bukaGrup(id: string, panel: Panel = "meja") {
    setGalatDetail("");
    open(id, panel);
    const galat = await muatUlangGrup(id);
    if (galat) setGalatDetail(galat);
  }

  /**
   * Jalankan aksi yang mengubah satu Grup: kirim ke server, ambil ulang Grup, buka detailnya, lalu tampilkan pesan.
   * @param aksi pemanggilan API.
   * @param id id Grup yang dimuat ulang (bukan id dari respons, karena respons bisa berupa Permintaan).
   * @returns pesan error, atau null jika berhasil.
   */
  async function aksiGrup(aksi: () => Promise<Hasil<unknown>>, id: string, pesanSukses: string): Promise<string | null> {
    setSibuk(true);
    const hasil = await aksi();
    const galat = hasil.ok ? await muatUlangGrup(id) : hasil.message;
    setSibuk(false);
    if (galat) return galat;
    open(id);
    setStatus(pesanSukses);
    return null;
  }

  /** Gabung Grup publik; error ditampilkan di status detail Grup. */
  async function join(id: string) {
    const galat = await aksiGrup(() => gabungGrup(id), id, "Kamu sudah bergabung dengan grup.");
    if (galat) setStatus(galat);
  }

  /** Gabung lewat kode undangan; error dikembalikan ke form kode. id Grup baru diketahui dari respons. */
  async function joinCode(kode: string): Promise<string | null> {
    const hasil = await gabungDenganKode(kode);
    if (!hasil.ok) return hasil.message;
    return aksiGrup(() => Promise.resolve(hasil), hasil.data.id, "Kamu sudah bergabung dengan grup.");
  }

  if (view.layar === "buat") {
    return <FormGrup onBack={() => show({ layar: "daftar" })} onSave={async input => {
      const hasil = await buatGrup(input);
      if (!hasil.ok) return hasil.message;
      return aksiGrup(() => Promise.resolve(hasil), hasil.data.id, "Grup berhasil dibuat.");
    }} />;
  }

  const group = "id" in view ? groups.find(item => item.detail.id === view.id) : undefined;
  if ("id" in view && !group) {
    // Detail Grup belum ada di cache: tampilkan status memuat atau error-nya.
    return (
      <>
        <button type="button" className={styles.back} onClick={() => show({ layar: "daftar" })}>← Daftar grup</button>
        <p className={galatDetail ? styles.error : styles.notice} role={galatDetail ? "alert" : "status"}>
          {galatDetail || "Memuat grup…"}
        </p>
      </>
    );
  }
  if (!group) {
    const pesan = statusDaftar.tahap === "memuat" ? "Memuat grup…" : statusDaftar.tahap === "gagal" ? statusDaftar.pesan : "";
    return <DaftarGrup groups={groups} pesan={pesan} onOpen={bukaGrup} onCreate={() => show({ layar: "buat" })} onJoinCode={joinCode} />;
  }

  const id = group.detail.id;
  // Hanya untuk panel tanpa API (Rak, Moderasi): perubahannya tetap di state lokal.
  const update: UpdateGrup = apply => setGroups(current => current.map(item => item.detail.id === id ? apply(item) : item));

  if (view.layar === "buka-meja" && group.detail.saya.isAnggota && group.detail.saya.bolehBukaMeja && !group.detail.saya.dibekukanSampai) {
    return <BukaMejaForm key={id} group={group} onBack={() => open(id)} onTerbit={(meja) => {
      terbitkanMeja(meja);
      show({ layar: "meja-terbit", id, mejaId: meja.detail.id });
    }} />;
  }

  if (view.layar === "meja-terbit") {
    const meja = mejaTerbit.find((item) => item.detail.id === view.mejaId);
    if (meja) return <MejaTerbit meja={meja} onBack={() => open(id)} />;
  }

  if (view.layar === "edit" && group.detail.saya.peran === "owner") {
    return <FormGrup detail={group.detail} onBack={() => open(id)} onSave={input =>
      aksiGrup(() => ubahGrup(id, input), id, "Pengaturan grup disimpan.")} />;
  }

  if (view.layar === "minta" && !group.detail.saya.isAnggota && !group.detail.saya.permintaanPending) {
    return <FormPermintaan group={group.detail} onBack={() => open(id)} onSend={pesan =>
      aksiGrup(() => kirimPermintaan(id, pesan), id, "Permintaan terkirim.")} />;
  }

  return (
    <DetailGrup
      key={id}
      group={group}
      panel={view.layar === "detail" ? view.panel : "meja"}
      status={status}
      sibuk={sibuk}
      onPanel={panel => open(id, panel)}
      onBack={() => { setStatus(""); show({ layar: "daftar" }); }}
      onJoin={() => join(id)}
      onRequest={() => show({ layar: "minta", id })}
      onEdit={() => show({ layar: "edit", id })}
      onBukaMeja={() => show({ layar: "buka-meja", id })}
      onLeave={async () => {
        // id Grup dipakai untuk muat ulang: respons DELETE tidak membawa data Grup.
        const galat = await aksiGrup(() => keluarDariGrup(id), id, "Kamu keluar dari grup.");
        if (galat) setStatus(galat);
      }}
      onRefresh={() => muatUlangGrup(id)}
      onUpdate={update}
    />
  );
}

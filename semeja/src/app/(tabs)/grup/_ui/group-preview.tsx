"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import type { z } from "zod";
import { BuatGrupBody, GabungKodeBody, PermintaanBody, type GrupDetail } from "@/contracts/grup";
import { formatJamMeja, formatTanggalMeja } from "../../_meja/jadwal-meja";
import { useMejaPreview } from "../../_meja/meja-preview-store";
import { mejaBerakhir } from "../../_meja/jalankan-meja";
import { useWaktuMeja } from "../../_meja/use-waktu-meja";
import { BukaMejaForm, MejaTerbit } from "./buka-meja-form";
import { LeaderboardPanel, RakPanel } from "./group-content-panels";
import {
  akunContoh, anggotaContoh, buatPreviewGrup, keanggotaanPengunjung, visibilitasLabel,
  type GrupPreviewData,
} from "./group-data";
import { AnggotaPanel, ModerasiPanel, PermintaanPanel, UndanganPanel, type UpdateGrup } from "./group-owner-panels";
import { formatPembekuan, mejaDiblokir, pembekuanSaya, useGrupPreview } from "./grup-preview-store";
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

function FormKode({ onJoin }: { onJoin: (kode: string) => boolean }) {
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = GabungKodeBody.safeParse({ code: String(fields.get("kode") ?? "").trim().toUpperCase() });
    if (!result.success || !onJoin(result.data.code)) setError("Kode contoh tidak ditemukan. Coba UTBK-CONTOH.");
  }

  return (
    <section className="retro-panel" aria-labelledby="grup-gabung-kode-title">
      <h2 id="grup-gabung-kode-title" className="panel-title">Gabung dengan kode</h2>
      <form className={styles.panelBody} method="post" onSubmit={submit}>
        <label className={styles.field}>Kode undangan<input name="kode" placeholder="UTBK-CONTOH" maxLength={32} required onChange={() => setError("")} /></label>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <button className={styles.primary} type="submit">Gabung dengan kode</button>
      </form>
    </section>
  );
}

function UndanganMasuk({ groups, onJoin }: { groups: GrupPreviewData[]; onJoin: (kode: string) => boolean }) {
  const kode = useSearchParams().get("undangan");
  if (kode === null) return null;
  const grup = groups.find(item => item.kodeContoh === kode);

  return (
    <section className="retro-panel" aria-labelledby="grup-undangan-masuk">
      <h2 id="grup-undangan-masuk" className="panel-title">Undangan Grup</h2>
      <div className={styles.panelBody}>
        {grup ? (
          <>
            <p>{grup.detail.nama} · {visibilitasLabel(grup.detail.visibilitas)}</p>
            <button type="button" className={styles.primary} onClick={() => {
              if (!onJoin(kode)) return;
              const url = new URL(window.location.href);
              url.searchParams.delete("undangan");
              window.history.replaceState(null, "", url);
            }}>{grup.detail.saya.isAnggota ? "Buka grup" : "Terima undangan"}</button>
          </>
        ) : <p role="alert" className={styles.error}>Link undangan tidak ditemukan. Periksa link atau masukkan kode undangan.</p>}
      </div>
    </section>
  );
}

function DaftarGrup({ groups, onOpen, onCreate, onJoinCode }: {
  groups: GrupPreviewData[];
  onOpen: (id: string, panel?: Panel) => void;
  onCreate: () => void;
  onJoinCode: (kode: string) => boolean;
}) {
  const mine = groups.filter(group => group.detail.saya.isAnggota);
  const discover = groups.filter(group => !group.detail.saya.isAnggota);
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
      <Suspense><UndanganMasuk groups={groups} onJoin={onJoinCode} /></Suspense>
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section aria-labelledby="grup-saya-title" className={styles.sectionStack}>
            <h2 id="grup-saya-title" className={styles.sectionTitle}>Grupmu</h2>
            {!mine.length && <p className={styles.notice}>Kamu belum bergabung dengan grup.</p>}
            {mine.map(({ detail }) => <KartuGrup key={detail.id} detail={detail} onOpen={() => onOpen(detail.id)} />)}
          </section>
          <section aria-labelledby="grup-temukan-title" className={styles.sectionStack}>
            <h2 id="grup-temukan-title" className={styles.sectionTitle}>Temukan grup</h2>
            {!discover.length && <p className={styles.notice}>Semua grup contoh sudah kamu ikuti.</p>}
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

function FormGrup({ detail, onSave, onBack }: { detail?: GrupDetail; onSave: (input: InputGrup) => void; onBack: () => void }) {
  const [visibilitas, setVisibilitas] = useState<GrupDetail["visibilitas"]>(detail?.visibilitas ?? "publik");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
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
    onSave(hasil.data);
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
            <button type="submit" className={styles.primary}>{detail ? "Simpan perubahan" : "Buat grup"}</button>
            <button type="button" className={styles.secondary} onClick={onBack}>Batal</button>
          </div>
        </form>
      </section>
    </div>
  );
}

function FormPermintaan({ group, onSend, onBack }: { group: GrupDetail; onSend: () => void; onBack: () => void }) {
  const [error, setError] = useState("");
  return (
    <div className={styles.narrow}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke grup</button>
      <h1 className="page-title">Minta gabung</h1>
      <section className="retro-panel" aria-labelledby="grup-minta-title">
        <h2 id="grup-minta-title" className="panel-title">{group.nama}</h2>
        <form className={styles.panelBody} method="post" onSubmit={(event) => {
          event.preventDefault();
          const pesan = String(new FormData(event.currentTarget).get("pesan") ?? "").trim();
          if (!PermintaanBody.safeParse({ pesan }).success) {
            setError("Tulis pesan singkat untuk Owner.");
            return;
          }
          onSend();
        }}>
          <label className={styles.field}>Pesan untuk Owner
            <textarea name="pesan" rows={5} maxLength={300} placeholder="Halo! Aku ingin ikut belajar bareng." required />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.primary} type="submit">Kirim permintaan</button>
        </form>
      </section>
    </div>
  );
}

function AgendaPanel({ group, riwayat = false }: { group: GrupPreviewData; riwayat?: boolean }) {
  const { semuaMeja } = useMejaPreview();
  const { diblokir } = useGrupPreview();
  const data = riwayat ? group.riwayat : group.agenda;
  const sumber = semuaMeja.filter(item => !mejaDiblokir(item.detail, diblokir)
    && (riwayat || item.detail.saya.isHost || group.agenda.some(agenda => agenda.mejaId === item.detail.id)));
  const agendaBaru = sumber.filter((item) => item.grup.id === group.detail.id && mejaBerakhir(item.detail.status) === riwayat).map(({ detail }) => {
    const mulai = new Date(detail.mulaiRencana);
    return {
      mejaId: detail.id,
      judul: detail.topik,
      waktu: `${formatTanggalMeja.format(mulai)} · ${formatJamMeja.format(mulai)} WIB${riwayat ? ` · ${detail.status === "selesai" ? "Selesai" : "Dibatalkan"}` : ""}`,
      tempat: detail.lokasi.tingkat === "persis" ? detail.lokasi.tempat.nama : detail.lokasi.area.label,
    };
  });
  const items = [...agendaBaru, ...data.filter(item => !semuaMeja.some(meja => meja.detail.id === item.mejaId))];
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

function DetailGrup({ group, panel, status, onPanel, onBack, onJoin, onRequest, onEdit, onLeave, onBukaMeja, onUpdate }: {
  group: GrupPreviewData;
  panel: Panel;
  status: string;
  onPanel: (panel: Panel) => void;
  onBack: () => void;
  onJoin: () => void;
  onRequest: () => void;
  onEdit: () => void;
  onLeave: () => void;
  onBukaMeja: () => void;
  onUpdate: UpdateGrup;
}) {
  const { detail } = group;
  const [confirmLeave, setConfirmLeave] = useState(false);
  const isOwner = detail.saya.peran === "owner";
  const pending = group.permintaan.filter(item => item.status === "pending").length;
  const reports = group.laporan.filter(item => item.status !== "selesai").length;
  const waktu = useWaktuMeja();
  const dibekukanSampai = pembekuanSaya(group, waktu);

  return (
    <>
      <button type="button" className={styles.back} onClick={onBack}>← Daftar grup</button>
      <HeroGrup detail={detail} />
      {status && <p className={styles.notice} role="status">{status}</p>}
      {dibekukanSampai && <p className={styles.notice} role="status">Kamu dibekukan di Grup ini sampai {formatPembekuan.format(new Date(dibekukanSampai))} WIB. Kamu tetap bisa melihat Grup dan Rak.</p>}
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
            {panel === "anggota" && <AnggotaPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "permintaan" && <PermintaanPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "moderasi" && <ModerasiPanel group={group} onUpdate={onUpdate} />}
            {isOwner && panel === "undangan" && detail.inviteCode && <UndanganPanel kode={detail.inviteCode} onOpen={onBack} />}
          </div>
          <aside className={styles.stack} aria-label="Akses grup saya">
            {detail.saya.bolehBukaMeja && !dibekukanSampai && (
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
                    <button type="button" className={styles.danger} onClick={() => { setConfirmLeave(false); onLeave(); }}>Ya, keluar</button>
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
                <button type="button" className={styles.primary} onClick={detail.visibilitas === "publik" ? onJoin : onRequest}>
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

export function GrupPreview() {
  const { mejaTerbit, terbitkanMeja } = useMejaPreview();
  const { groups, setGroups, gabungGrup } = useGrupPreview();
  const waktu = useWaktuMeja();
  const [view, setView] = useState<View>({ layar: "daftar" });
  const [status, setStatus] = useState("");

  function show(next: View) {
    setView(next);
    window.scrollTo(0, 0);
  }

  function open(id: string, panel: Panel = "meja") {
    setStatus("");
    show({ layar: "detail", id, panel });
  }

  function join(id: string) {
    gabungGrup(id);
    open(id);
    setStatus("Kamu sudah bergabung dengan grup contoh.");
  }

  function joinCode(kode: string) {
    const found = groups.find(item => item.kodeContoh === kode);
    if (!found) return false;
    if (found.detail.saya.isAnggota) open(found.detail.id);
    else join(found.detail.id);
    return true;
  }

  if (view.layar === "buat") {
    return <FormGrup onBack={() => show({ layar: "daftar" })} onSave={input => {
      const id = crypto.randomUUID();
      const group = buatPreviewGrup({ ...input, id, deskripsi: input.deskripsi ?? null }, akunContoh, "owner", `SEMEJA-${id.slice(0, 8).toUpperCase()}`, [anggotaContoh(akunContoh, "owner")]);
      setGroups(current => [...current, group]);
      open(id);
      setStatus("Grup contoh berhasil dibuat.");
    }} />;
  }

  const group = "id" in view ? groups.find(item => item.detail.id === view.id) : undefined;
  if (!group) {
    return <DaftarGrup groups={groups} onOpen={open} onCreate={() => show({ layar: "buat" })} onJoinCode={joinCode} />;
  }

  const id = group.detail.id;
  const update: UpdateGrup = apply => setGroups(current => current.map(item => item.detail.id === id ? apply(item) : item));

  if (view.layar === "buka-meja" && group.detail.saya.isAnggota && group.detail.saya.bolehBukaMeja && !pembekuanSaya(group, waktu)) {
    return <BukaMejaForm key={id} group={group} onBack={() => open(id)} onTerbit={(meja) => {
      if (pembekuanSaya(group, Date.now())) return;
      terbitkanMeja(meja);
      show({ layar: "meja-terbit", id, mejaId: meja.detail.id });
    }} />;
  }

  if (view.layar === "meja-terbit") {
    const meja = mejaTerbit.find((item) => item.detail.id === view.mejaId);
    if (meja) return <MejaTerbit meja={meja} group={group} onBack={() => open(id)} />;
  }

  if (view.layar === "edit" && group.detail.saya.peran === "owner") {
    return <FormGrup detail={group.detail} onBack={() => open(id)} onSave={input => {
      update(current => ({ ...current, detail: { ...current.detail, ...input, deskripsi: input.deskripsi ?? null } }));
      open(id);
      setStatus("Pengaturan grup contoh disimpan.");
    }} />;
  }

  if (view.layar === "minta" && !group.detail.saya.isAnggota && !group.detail.saya.permintaanPending) {
    return <FormPermintaan group={group.detail} onBack={() => open(id)} onSend={() => {
      update(current => ({ ...current, detail: { ...current.detail, saya: { ...current.detail.saya, permintaanPending: true } } }));
      open(id);
    }} />;
  }

  return (
    <DetailGrup
      key={id}
      group={group}
      panel={view.layar === "detail" ? view.panel : "meja"}
      status={status}
      onPanel={panel => open(id, panel)}
      onBack={() => { setStatus(""); show({ layar: "daftar" }); }}
      onJoin={() => join(id)}
      onRequest={() => show({ layar: "minta", id })}
      onEdit={() => show({ layar: "edit", id })}
      onBukaMeja={() => show({ layar: "buka-meja", id })}
      onLeave={() => {
        update(current => {
          const anggota = current.anggota.filter(item => item.profil.id !== akunContoh.id);
          return { ...current, anggota, detail: { ...current.detail, jumlahAnggota: anggota.length, saya: keanggotaanPengunjung } };
        });
        open(id);
        setStatus("Kamu keluar dari grup contoh.");
      }}
      onUpdate={update}
    />
  );
}

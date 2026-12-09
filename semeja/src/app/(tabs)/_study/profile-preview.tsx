"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { NamaMinatProfil, UbahProfilBody, ProfilSaya, Statistik } from "@/contracts/akun";
import { AkunApiError, requestAkun } from "@/lib/akun-client";
import { supabase } from "@/lib/supabase";
import { tanggalWib } from "@/lib/waktu-wib";
import { DaftarDiblokirLive } from "../grup/_ui/moderasi-live";
import { durasiBelajar } from "./preview-data";
import { useStudyPreview } from "./study-preview";
import styles from "./study.module.css";

const periods: { range: Statistik["range"]; label: string; title: string }[] = [
  { range: "day", label: "Hari", title: "Hari ini" },
  { range: "week", label: "Minggu", title: "Minggu ini" },
  { range: "month", label: "Bulan", title: "Bulan ini" },
];
const hariSingkat = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function dataGrafik(data: Statistik) {
  if (data.range !== "month") {
    return data.perHari.map(row => ({
      ...row,
      label: hariSingkat[new Date(row.tanggal).getUTCDay()],
    }));
  }

  return Array.from({ length: Math.ceil(data.perHari.length / 7) }, (_, index) => {
    const minggu = data.perHari.slice(index * 7, (index + 1) * 7);
    return {
      tanggal: minggu[0].tanggal,
      label: `Minggu ${index + 1}`,
      soloDetik: minggu.reduce((sum, row) => sum + row.soloDetik, 0),
      mejaDetik: minggu.reduce((sum, row) => sum + row.mejaDetik, 0),
    };
  });
}

export function GrafikBelajar({ data }: { data: Statistik }) {
  const rows = dataGrafik(data);
  const maksimum = Math.max(1, ...rows.flatMap(row => [row.soloDetik, row.mejaDetik]));
  const periode = periods.find(item => item.range === data.range)?.title;

  return (
    <section className="retro-panel" aria-labelledby="study-stats-title">
      <h2 className="panel-title" id="study-stats-title">Statistik belajar</h2>
      <div className={styles.chartCard}>
        <p className={styles.eyebrow}>{periode}</p>
        <p className={styles.chartTotal}>{durasiBelajar(data.totalDetik)}</p>
        {data.totalDetik === 0 && <p className={styles.muted}>Belum ada waktu belajar pada periode ini.</p>}
        <ul className={styles.chart} aria-label="Perbandingan waktu belajar mandiri dan Meja">
          {rows.map(row => (
            <li className={styles.chartGroup} key={row.tanggal}>
              <div
                className={styles.bars}
                role="img"
                aria-label={`${row.label}, Meja ${durasiBelajar(row.mejaDetik)}, Mandiri ${durasiBelajar(row.soloDetik)}`}
              >
                <span className={styles.mejaBar} style={{ "--size": `${row.mejaDetik / maksimum * 100}%` } as CSSProperties} />
                <span className={styles.soloBar} style={{ "--size": `${row.soloDetik / maksimum * 100}%` } as CSSProperties} />
              </div>
              <span className={styles.chartLabel} aria-hidden="true">{row.label}</span>
            </li>
          ))}
        </ul>
        <div className={styles.chartLegend}>
          <span><i className={styles.mejaBar} aria-hidden="true" />Meja {durasiBelajar(data.mejaDetik)}</span>
          <span><i className={styles.soloBar} aria-hidden="true" />Mandiri {durasiBelajar(data.soloDetik)}</span>
        </div>
      </div>
    </section>
  );
}

function EditProfil({ profil, onSave, onCancel }: {
  profil: ProfilSaya;
  onSave: (data: ReturnType<typeof UbahProfilBody.parse>) => Promise<void>;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const [errorMinat, setErrorMinat] = useState("");
  const [draft, setDraft] = useState(profil);
  const [minat, setMinat] = useState(() => profil.minat.map(({ nama }) => nama));
  const [editorMinat, setEditorMinat] = useState<{ indeks: number | null; nama: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const inputMinat = useRef<HTMLInputElement>(null);
  const sedangMengubahMinat = editorMinat !== null;
  const minatBerubah = minat.length !== profil.minat.length || minat.some((nama, indeks) => nama !== profil.minat[indeks]?.nama);

  useEffect(() => {
    if (sedangMengubahMinat) inputMinat.current?.focus();
  }, [sedangMengubahMinat]);

  function simpanMinat() {
    if (!editorMinat) return;
    const { indeks, nama: isian } = editorMinat;
    const nama = isian.trim();
    const berikutnya = indeks === null ? [...minat, nama] : minat.map((item, i) => i === indeks ? nama : item);
    const hasil = NamaMinatProfil.safeParse(berikutnya);
    if (!hasil.success) {
      setErrorMinat(hasil.error.issues[0].message);
      return;
    }
    if (minat.some((item, i) => i !== indeks && item.toLowerCase() === nama.toLowerCase())) {
      setErrorMinat("Minat ini sudah ada di daftar.");
      return;
    }
    setMinat(hasil.data);
    setEditorMinat(null);
    setErrorMinat("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sibuk || sedangMengubahMinat) return;
    const checked = UbahProfilBody.safeParse({
      nama: draft.nama.trim(),
      pendidikan: draft.pendidikan ?? "",
      bio: draft.bio ?? "",
      minatNama: minatBerubah ? minat : undefined,
    });
    if (!checked.success || !checked.data.nama) {
      setError("Periksa kembali nama, pendidikan, dan biografi.");
      return;
    }
    setSibuk(true);
    setError("");
    try {
      await onSave(checked.data);
    } catch (error) {
      setError(error instanceof AkunApiError ? error.message : "Perubahan profil gagal disimpan.");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className={styles.narrow}>
      <h1 className="page-title">Ubah profil</h1>
      <section className="retro-panel" aria-labelledby="edit-study-profile-title">
        <h2 className="panel-title" id="edit-study-profile-title">Profil saya</h2>
        <form className={styles.form} method="post" onSubmit={submit}>
          <div className={styles.profileFields}>
            <label className={styles.field}>Nama
              <input name="nama" value={draft.nama} maxLength={60} required
                onChange={event => setDraft({ ...draft, nama: event.currentTarget.value })} />
            </label>
            <dl className={styles.field}>
              <dt>Nama pengguna</dt>
              <dd className={styles.readOnlyValue}>@{profil.username}</dd>
            </dl>
          </div>
          <label className={styles.field}>Pendidikan terakhir (opsional)
            <input name="pendidikan" value={draft.pendidikan ?? ""} maxLength={60}
              onChange={event => setDraft({ ...draft, pendidikan: event.currentTarget.value })} />
          </label>
          <label className={styles.field}>Biografi (opsional)
            <textarea name="bio" value={draft.bio ?? ""} maxLength={160} rows={3}
              onChange={event => setDraft({ ...draft, bio: event.currentTarget.value })} />
          </label>
          <section className={styles.interestEditor} aria-labelledby="profil-minat-judul">
            <h3 id="profil-minat-judul">Minat belajar</h3>
            {minat.length ? (
              <ul className={styles.interestRows}>
                {minat.map((nama, indeks) => (
                  <li key={nama}>
                    <span>{nama}</span>
                    <div className={styles.actions}>
                      <button type="button" className={styles.secondary} aria-label={`Ubah minat ${nama}`} disabled={sibuk || sedangMengubahMinat}
                        onClick={() => setEditorMinat({ indeks, nama })}>Ubah</button>
                      <button type="button" className={styles.danger} aria-label={`Hapus minat ${nama}`} disabled={sibuk || sedangMengubahMinat}
                        onClick={() => setMinat((daftar) => daftar.filter((_, i) => i !== indeks))}>Hapus</button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className={styles.muted}>Belum ada minat belajar.</p>}
            {editorMinat ? (
              <div className={styles.interestEntry}>
                <label className={styles.field}>
                  {editorMinat.indeks === null ? "Minat baru" : "Nama minat"}
                  <input ref={inputMinat} autoComplete="off" value={editorMinat.nama} maxLength={40}
                    aria-invalid={Boolean(errorMinat)} aria-describedby={errorMinat ? "profil-minat-gagal" : undefined}
                    onChange={(event) => {
                      setEditorMinat({ ...editorMinat, nama: event.currentTarget.value });
                      setErrorMinat("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                      event.preventDefault();
                      simpanMinat();
                    }} />
                </label>
                {errorMinat && <p className={styles.error} id="profil-minat-gagal" role="alert">{errorMinat}</p>}
                <div className={styles.actions}>
                  <button type="button" className={styles.primary} onClick={simpanMinat}>
                    {editorMinat.indeks === null ? "Tambahkan" : "Terapkan perubahan"}
                  </button>
                  <button type="button" className={styles.secondary} aria-label="Batalkan perubahan minat" onClick={() => {
                    setEditorMinat(null);
                    setErrorMinat("");
                  }}>Batal</button>
                </div>
              </div>
            ) : (
              <div className={styles.actions}>
                <button type="button" className={styles.secondary} disabled={sibuk} onClick={() => setEditorMinat({ indeks: null, nama: "" })}>+ Tambah minat</button>
              </div>
            )}
            {minatBerubah && !sedangMengubahMinat && <small className={styles.muted}>Pilih Simpan profil untuk menyimpan perubahan minat.</small>}
          </section>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary} disabled={sibuk || sedangMengubahMinat}>{sibuk ? "Menyimpan…" : "Simpan profil"}</button>
            <button type="button" className={styles.secondary} disabled={sibuk} onClick={onCancel}>Batal</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ProfilPreview() {
  const { profil, setProfil, accessToken } = useStudyPreview();
  const [range, setRange] = useState<Statistik["range"]>("week");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [keluarError, setKeluarError] = useState("");
  const [hasil, setHasil] = useState<{ range: Statistik["range"]; data?: Statistik; error?: string }>();
  const [ulangan, setUlangan] = useState(0);
  const statistik = hasil?.range === range ? hasil : undefined;
  const data = statistik?.data;

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ range, date: tanggalWib(new Date()) });
    requestAkun(`/api/stats?${query}`, Statistik, { token: accessToken, signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setHasil({ range, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setHasil({ range, error: "Statistik belum dapat dimuat." });
      });
    return () => controller.abort();
  }, [accessToken, range, ulangan]);

  if (editing) {
    return <EditProfil profil={profil} onCancel={() => setEditing(false)} onSave={async (body) => {
      const updated = await requestAkun("/api/me", ProfilSaya, { token: accessToken, method: "PATCH", body });
      setProfil(updated);
      setEditing(false);
      setMessage("Profil berhasil diperbarui.");
    }} />;
  }

  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1 className="page-title">Profil &amp; statistik</h1>
        </div>
      </header>
      {message && <p className={styles.notice} role="status">{message}</p>}
      <div className={styles.profileLayout}>
        <section className={styles.profileCard} aria-labelledby="study-profile-name">
          <span className={styles.avatar} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
          <div>
            <h2 id="study-profile-name">{profil.nama}</h2>
            <p>@{profil.username}</p>
            {profil.bio && <p>{profil.bio}</p>}
            {profil.minat.length > 0 && (
              <ul className={styles.interestList} aria-label="Minat belajar">
                {profil.minat.map(item => <li key={item.id}>{item.nama}</li>)}
              </ul>
            )}
          </div>
          <button type="button" className={styles.secondary} onClick={() => {
            setMessage("");
            setEditing(true);
          }}>Ubah profil</button>
        </section>
        <div className={styles.profileStats}>
          <div className={styles.segmented} role="group" aria-label="Periode statistik">
            {periods.map(item => (
              <button key={item.range} type="button" aria-pressed={range === item.range} onClick={() => {
                if (range === item.range) return;
                setHasil(undefined);
                setRange(item.range);
              }}>{item.label}</button>
            ))}
          </div>
          {data ? <GrafikBelajar data={data} /> : (
            <section className="retro-panel" aria-labelledby="study-stats-title">
              <h2 className="panel-title" id="study-stats-title">Statistik belajar</h2>
              <div className={styles.chartCard}>
                {statistik?.error ? (
                  <div className={styles.form}>
                    <p className={styles.error} role="alert">{statistik.error}</p>
                    <button type="button" className={styles.secondary} onClick={() => {
                      setHasil(undefined);
                      setUlangan((current) => current + 1);
                    }}>Muat ulang statistik</button>
                  </div>
                ) : <p role="status">Memuat statistik…</p>}
              </div>
            </section>
          )}
        </div>
        <aside className={styles.profileAside} aria-label="Riwayat, topik, dan grup belajar">
          <section className="retro-panel" aria-labelledby="profile-riwayat-title">
            <h2 className="panel-title" id="profile-riwayat-title">Riwayat Meja</h2>
            <div className={styles.form}>
              <Link className={styles.secondary} href="/profil/riwayat">Lihat Riwayat Meja</Link>
            </div>
          </section>
          {data && (
            <section className="retro-panel" aria-labelledby="profile-topics-title">
              <h2 className="panel-title" id="profile-topics-title">Per topik</h2>
              {data.perTopik.length ? (
                <ul className={styles.topicTotals}>
                  {data.perTopik.map(item => (
                    <li key={`${item.sumber}:${item.topicId ?? item.nama}`}>
                      <span>{item.nama} · {item.sumber === "solo" ? "Mandiri" : "Meja"}</span>
                      <strong>{durasiBelajar(item.detik)}</strong>
                    </li>
                  ))}
                </ul>
              ) : <p className={styles.chartCard}>Belum ada durasi per topik.</p>}
            </section>
          )}
          <section className="retro-panel" aria-labelledby="profile-groups-title">
            <h2 className="panel-title" id="profile-groups-title">Grup diikuti</h2>
            <div className={styles.form}>
              {profil.grup.map(grup => <p key={grup.id}>{grup.nama}</p>)}
              <Link className={styles.secondary} href="/grup">Buka Grup</Link>
            </div>
          </section>
          <section id="akun-diblokir" className="retro-panel" aria-labelledby="profile-blocked-title">
            <h2 className="panel-title" id="profile-blocked-title">Akun diblokir</h2>
            <DaftarDiblokirLive className={styles.form} />
          </section>
          <button type="button" className={styles.secondary} onClick={async () => {
            setKeluarError("");
            try {
              const result = await supabase?.auth.signOut({ scope: "local" });
              if (result?.error) setKeluarError("Belum dapat keluar. Coba lagi.");
            } catch {
              setKeluarError("Belum dapat keluar. Coba lagi.");
            }
          }}>Keluar</button>
          {keluarError && <p className={styles.error} role="alert">{keluarError}</p>}
        </aside>
      </div>
    </>
  );
}

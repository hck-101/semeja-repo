"use client";

import Link from "next/link";
import { useState, type CSSProperties, type FormEvent } from "react";
import { UbahProfilBody, type ProfilSaya, type Statistik } from "@/contracts/akun";
import { durasiBelajar, statistikContoh } from "./preview-data";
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
      label: `M${index + 1}`,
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
        <ul className={styles.chart} aria-label="Perbandingan waktu belajar Solo dan Meja">
          {rows.map(row => (
            <li className={styles.chartGroup} key={row.tanggal}>
              <div
                className={styles.bars}
                role="img"
                aria-label={`${row.label}, Meja ${durasiBelajar(row.mejaDetik)}, Solo ${durasiBelajar(row.soloDetik)}`}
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
          <span><i className={styles.soloBar} aria-hidden="true" />Solo {durasiBelajar(data.soloDetik)}</span>
        </div>
      </div>
    </section>
  );
}

function EditProfil({ profil, onSave, onCancel }: {
  profil: ProfilSaya;
  onSave: (data: ProfilSaya) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const checked = UbahProfilBody.safeParse({
      nama: String(fields.get("nama") ?? "").trim(),
      pendidikan: String(fields.get("pendidikan") ?? "").trim(),
      bio: String(fields.get("bio") ?? "").trim(),
    });
    if (!checked.success || !checked.data.nama) {
      setError("Lengkapi nama sebelum menyimpan profil.");
      return;
    }
    onSave({
      ...profil,
      nama: checked.data.nama,
      pendidikan: checked.data.pendidikan || null,
      bio: checked.data.bio || null,
    });
  }

  return (
    <div className={styles.narrow}>
      <h1 className="page-title">Edit profil</h1>
      <section className="retro-panel" aria-labelledby="edit-study-profile-title">
        <h2 className="panel-title" id="edit-study-profile-title">Profil saya</h2>
        <form className={styles.form} method="post" onSubmit={submit}>
          <label className={styles.field}>Nama
            <input name="nama" defaultValue={profil.nama} maxLength={60} required />
          </label>
          <label className={styles.field}>Pendidikan terakhir (opsional)
            <input name="pendidikan" defaultValue={profil.pendidikan ?? ""} maxLength={60} />
          </label>
          <label className={styles.field}>Bio (opsional)
            <textarea name="bio" defaultValue={profil.bio ?? ""} maxLength={160} rows={3} />
          </label>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="submit" className={styles.primary}>Simpan profil</button>
            <button type="button" className={styles.secondary} onClick={onCancel}>Batal</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function ProfilPreview() {
  const { profil, setProfil, sesi, topik } = useStudyPreview();
  const [range, setRange] = useState<Statistik["range"]>("week");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const data = statistikContoh(range, sesi, topik);

  if (editing) {
    return <EditProfil profil={profil} onCancel={() => setEditing(false)} onSave={updated => {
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
          <p>Pratinjau data belajar</p>
        </div>
      </header>
      {message && <p className={styles.notice} role="status">{message}</p>}
      <div className={styles.profileLayout}>
        <section className={styles.profileCard} aria-labelledby="study-profile-name">
          <span className={styles.avatar} aria-hidden="true">{profil.nama.charAt(0).toUpperCase()}</span>
          <div>
            <h2 id="study-profile-name">{profil.nama}</h2>
            <p>@{profil.username}{profil.minat.length > 0 && ` · ${profil.minat.map(item => item.nama).join(", ")}`}</p>
            {profil.bio && <p>{profil.bio}</p>}
          </div>
          <button type="button" className={styles.secondary} onClick={() => {
            setMessage("");
            setEditing(true);
          }}>Edit profil</button>
        </section>
        <div className={styles.profileStats}>
          <div className={styles.segmented} role="group" aria-label="Periode statistik">
            {periods.map(item => (
              <button key={item.range} type="button" aria-pressed={range === item.range} onClick={() => setRange(item.range)}>{item.label}</button>
            ))}
          </div>
          <GrafikBelajar data={data} />
        </div>
        <aside className={styles.profileAside} aria-label="Riwayat, topik, dan grup belajar">
          <section className="retro-panel" aria-labelledby="profile-riwayat-title">
            <h2 className="panel-title" id="profile-riwayat-title">Riwayat Meja</h2>
            <div className={styles.form}>
              <Link className={styles.secondary} href="/profil/riwayat">Lihat Riwayat Meja</Link>
            </div>
          </section>
          <section className="retro-panel" aria-labelledby="profile-topics-title">
            <h2 className="panel-title" id="profile-topics-title">Per topik</h2>
            <ul className={styles.topicTotals}>
              {data.perTopik.map(item => (
                <li key={item.topicId ?? item.nama}><span>{item.nama}</span><strong>{durasiBelajar(item.detik)}</strong></li>
              ))}
            </ul>
          </section>
          <section className="retro-panel" aria-labelledby="profile-groups-title">
            <h2 className="panel-title" id="profile-groups-title">Grup diikuti</h2>
            <div className={styles.form}>
              {profil.grup.map(grup => <p key={grup.id}>{grup.nama}</p>)}
              <Link className={styles.secondary} href="/grup">Buka Grup</Link>
            </div>
          </section>
          <Link className={styles.secondary} href="/masuk">Pratinjau akun</Link>
        </aside>
      </div>
    </>
  );
}

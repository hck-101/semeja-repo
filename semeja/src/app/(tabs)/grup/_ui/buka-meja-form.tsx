import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ProfilRingkas } from "@/contracts/akun";
import { BuatMejaBody, type SegmenRencana } from "@/contracts/meja";
import type { Tempat } from "@/contracts/tempat";
import { buatMejaPratinjau, hariIniWib } from "../../_meja/buka-meja-contoh";
import { formatJamMeja, formatTanggalMeja, labelAktivitas, totalMenitRundown } from "../../_meja/jadwal-meja";
import { minatContoh, type MejaContoh } from "../../_meja/meja-contoh";
import { QrHostPreview } from "../../_meja/qr-preview";
import { mejaBerakhir } from "../../_meja/jalankan-meja";
import { RundownMejaPreview } from "../../_meja/rundown-meja-preview";
import { EditSegmen, IsiPatokan, PilihCohost, PilihTempat, type PatokanDraft } from "./buka-meja-pilihan";
import { akunContoh, type GrupPreviewData } from "./group-data";
import styles from "./buka-meja.module.css";

type Layar = { nama: "form" | "tempat" | "patokan" | "cohost" } | { nama: "segmen"; id?: string };
type SegmenDraft = SegmenRencana & { id: string };

export function BukaMejaForm({ group, onBack, onTerbit }: {
  group: GrupPreviewData;
  onBack: () => void;
  onTerbit: (meja: MejaContoh) => void;
}) {
  const [layar, setLayar] = useState<Layar>({ nama: "form" });
  const [hariIni] = useState(hariIniWib);
  const [jadwal, setJadwal] = useState({ tanggal: hariIni, jam: "" });
  const [mapel, setMapel] = useState("");
  const [topik, setTopik] = useState("");
  const [suasana, setSuasana] = useState("");
  const [tempat, setTempat] = useState<Tempat | null>(null);
  const [patokan, setPatokan] = useState<PatokanDraft>({ teks: "", fotoUrl: null });
  const [cohost, setCohost] = useState<ProfilRingkas | null>(null);
  const [materiId, setMateriId] = useState<string[]>([]);
  const [rundown, setRundown] = useState<SegmenDraft[]>([]);
  const [durasi, setDurasi] = useState(60);
  const [error, setError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const calonCohost = group.anggota.map(({ profil }) => profil).filter((orang) => orang.id !== akunContoh.id);
  const segmen = rundown.length ? rundown : [{ aktivitas: "belajar_mandiri" as const, durasiRencanaMenit: durasi, catatan: null }];
  const totalMenit = totalMenitRundown(segmen);
  const mulai = Date.parse(`${jadwal.tanggal}T${jadwal.jam}:00+07:00`);
  const selesai = Number.isFinite(mulai) ? new Date(mulai + totalMenit * 60_000) : null;
  const lintasHari = selesai && formatTanggalMeja.format(selesai) !== formatTanggalMeja.format(new Date(mulai));

  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [layar]);

  function keForm() {
    setError("");
    setLayar({ nama: "form" });
  }

  function geserSegmen(index: number, arah: -1 | 1) {
    setRundown((current) => {
      const berikutnya = index + arah;
      const hasil = [...current];
      [hasil[index], hasil[berikutnya]] = [hasil[berikutnya], hasil[index]];
      return hasil;
    });
  }

  function terbitkan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mapel.trim() || !topik.trim()) {
      setError("Isi mata pelajaran dan topik.");
      return;
    }
    if (!tempat || (group.detail.visibilitas === "publik" && !tempat.isPublik)) {
      setError("Pilih lokasi yang sesuai dengan visibilitas Grup.");
      return;
    }
    if (!Number.isFinite(mulai) || mulai <= Date.now()) {
      setError("Pilih tanggal dan jam mulai setelah waktu saat ini di WIB.");
      return;
    }

    const hasil = BuatMejaBody.safeParse({
      mapel: mapel.trim(), topik: topik.trim(), mulaiRencana: new Date(mulai).toISOString(), tempatId: tempat.id,
      patokanTeks: patokan.teks || undefined, suasana: suasana.trim() || undefined, cohostId: cohost?.id,
      segmen, materiRakIds: materiId,
    });
    if (!hasil.success) {
      setError(totalMenit > 720 ? "Total durasi rundown maksimal 12 jam." : "Periksa isian Meja dan rundown.");
      return;
    }

    const materi = group.rak.filter((item) => hasil.data.materiRakIds.includes(item.id));
    onTerbit(buatMejaPratinjau(hasil.data, group.detail, akunContoh, cohost, tempat, materi, patokan.fotoUrl));
  }

  if (layar.nama !== "form") {
    const judul = {
      tempat: "Pilih lokasi",
      patokan: "Patokan Meja",
      cohost: "Pilih co-host",
      segmen: layar.nama === "segmen" && layar.id ? "Edit segmen" : "Tambah segmen",
    }[layar.nama];
    return (
      <div className={styles.page}>
        <button type="button" className={styles.back} onClick={keForm}>← Buka Meja</button>
        <h1 className="page-title" ref={title} tabIndex={-1}>{judul}</h1>
        <section className={`retro-panel ${styles.editor}`} aria-label={judul}>
          <h2 className="panel-title">{group.detail.nama}</h2>
          {layar.nama === "tempat" && <PilihTempat visibilitas={group.detail.visibilitas} terpilih={tempat} onPilih={(item) => { setTempat(item); keForm(); }} />}
          {layar.nama === "patokan" && <IsiPatokan patokan={patokan} onSimpan={(item) => { setPatokan(item); keForm(); }} />}
          {layar.nama === "cohost" && <PilihCohost anggota={calonCohost} cohost={cohost} onPilih={(item) => { setCohost(item); keForm(); }} />}
          {layar.nama === "segmen" && <EditSegmen awal={rundown.find((item) => item.id === layar.id) ?? null} onSimpan={(item) => {
            const id = layar.id ?? crypto.randomUUID();
            setRundown((current) => layar.id ? current.map((entry) => entry.id === id ? { ...item, id } : entry) : [...current, { ...item, id }]);
            keForm();
          }} />}
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← {group.detail.nama}</button>
      <h1 className="page-title" ref={title} tabIndex={-1}>Buka Meja</h1>
      <form className={styles.columns} onSubmit={terbitkan}>
        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-detail-buka-meja">
            <h2 id="judul-detail-buka-meja" className="panel-title">Detail Meja</h2>
            <div className={styles.body}>
              <div className={styles.pair}>
                <label className={styles.field}>
                  Mata pelajaran
                  <input required list="saran-mapel-meja" value={mapel} maxLength={60} onChange={(event) => setMapel(event.target.value)} placeholder="Bahasa Inggris" />
                  <datalist id="saran-mapel-meja">{minatContoh.map((item) => <option key={item.id}>{item.nama}</option>)}</datalist>
                </label>
                <label className={styles.field}>
                  Topik
                  <input required value={topik} maxLength={120} onChange={(event) => setTopik(event.target.value)} placeholder="Speaking practice" />
                </label>
                <label className={styles.field}>
                  Tanggal mulai
                  <input required type="date" min={hariIni} value={jadwal.tanggal} onChange={(event) => setJadwal({ ...jadwal, tanggal: event.target.value })} />
                </label>
                <label className={styles.field}>
                  Jam mulai (WIB)
                  <input required type="time" value={jadwal.jam} onChange={(event) => setJadwal({ ...jadwal, jam: event.target.value })} />
                </label>
              </div>
              <button type="button" className={styles.choice} onClick={() => setLayar({ nama: "tempat" })}>
                <strong>{tempat ? "Ganti lokasi" : "Pilih lokasi"}</strong>
                {tempat && <span>{tempat.nama} · {tempat.alamat}</span>}
              </button>
              <button type="button" className={styles.choice} onClick={() => setLayar({ nama: "patokan" })}>
                <strong>Patokan Meja</strong>
                <span>{patokan.teks || (patokan.fotoUrl ? "Foto patokan ditambahkan" : "Tambah petunjuk lokasi atau foto")}</span>
              </button>
              <div className={styles.pair}>
                <label className={styles.field}>
                  Suasana <span className={styles.hint}>Opsional</span>
                  <input value={suasana} maxLength={60} onChange={(event) => setSuasana(event.target.value)} placeholder="Diskusi aktif" />
                </label>
                <button type="button" className={styles.choice} onClick={() => setLayar({ nama: "cohost" })}>
                  <strong>Pilih co-host</strong>
                  <span>{cohost ? `@${cohost.username}` : "Opsional"}</span>
                </button>
              </div>
            </div>
          </section>

          {group.rak.length > 0 && (
            <section className="retro-panel" aria-labelledby="judul-materi-buka-meja">
              <h2 id="judul-materi-buka-meja" className="panel-title">Materi dari Rak</h2>
              <div className={styles.body}>
                {group.rak.map((item) => (
                  <label key={item.id} className={styles.check}>
                    <input type="checkbox" checked={materiId.includes(item.id)} disabled={materiId.length === 10 && !materiId.includes(item.id)}
                      onChange={(event) => setMateriId(event.target.checked ? [...materiId, item.id] : materiId.filter((id) => id !== item.id))}
                    />
                    {item.judul}
                  </label>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className={styles.stack}>
          <section className="retro-panel" aria-labelledby="judul-rundown-buka-meja">
            <h2 id="judul-rundown-buka-meja" className="panel-title">Rundown</h2>
            <div className={styles.body}>
              {rundown.length ? (
                <ol className={styles.segments}>
                  {rundown.map((item, index) => (
                    <li key={item.id}>
                      <div className={styles.segmentTitle}>
                        <span className={styles.step}>{index + 1}</span>
                        <div><strong>{labelAktivitas[item.aktivitas]}</strong>{item.catatan && <p>{item.catatan}</p>}</div>
                        <span>{item.durasiRencanaMenit} mnt</span>
                      </div>
                      {item.aktivitas === "flashcard" && <p className={styles.hint}>Belum ada kartu.</p>}
                      {item.aktivitas === "quiz" && <p className={styles.hint}>Belum ada soal.</p>}
                      <div className={styles.segmentActions}>
                        <button type="button" onClick={() => setLayar({ nama: "segmen", id: item.id })} aria-label={`Edit segmen ${index + 1}`}>Edit</button>
                        <button type="button" onClick={() => geserSegmen(index, -1)} disabled={index === 0} aria-label={`Naikkan segmen ${index + 1}`}>↑</button>
                        <button type="button" onClick={() => geserSegmen(index, 1)} disabled={index === rundown.length - 1} aria-label={`Turunkan segmen ${index + 1}`}>↓</button>
                        <button type="button" onClick={() => setRundown(rundown.filter((entry) => entry.id !== item.id))} aria-label={`Hapus segmen ${index + 1}`}>Hapus</button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <label className={styles.field}>
                  Durasi belajar mandiri
                  <select value={durasi} onChange={(event) => setDurasi(Number(event.target.value))}>
                    {[30, 45, 60, 90, 120].map((menit) => <option key={menit} value={menit}>{menit} menit</option>)}
                  </select>
                </label>
              )}
              <button type="button" className={styles.secondary} disabled={rundown.length >= 20} onClick={() => setLayar({ nama: "segmen" })}>+ Tambah segmen</button>
              <div className={styles.summary} aria-live="polite">
                <strong>Total rencana {totalMenit} menit</strong>
                {selesai && <p>Perkiraan selesai {lintasHari && `${formatTanggalMeja.format(selesai)} · `}{formatJamMeja.format(selesai)} WIB.</p>}
                {totalMenit > 720 && <p>Maksimal 12 jam.</p>}
              </div>
            </div>
          </section>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button type="submit" className={styles.primary}>Buka Meja</button>
        </div>
      </form>
    </div>
  );
}

export function MejaTerbit({ meja, onBack }: { meja: MejaContoh; onBack: () => void }) {
  const [layar, setLayar] = useState<"terbit" | "qr" | "rundown" | "batal">("terbit");
  const { detail } = meja;
  const mulai = new Date(detail.mulaiRencana);

  if (mejaBerakhir(detail.status)) return <RundownMejaPreview id={detail.id} onBack={onBack} labelKembali="Kembali ke Grup" />;
  if (layar === "rundown" || layar === "batal") {
    return <RundownMejaPreview id={detail.id} awal={layar === "batal" ? "batal" : "utama"} onBack={() => setLayar("terbit")} labelKembali="Kembali ke layar terbit" />;
  }
  if (layar === "qr") return <QrHostPreview topik={detail.topik} onBack={() => setLayar("terbit")} />;
  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke Grup</button>
      <h1 className="page-title">Meja terbit</h1>
      <div className={styles.columns}>
        <section className={`retro-panel ${styles.published}`} aria-label="Ringkasan Meja yang terbit">
          <h2 className="panel-title">Meja {detail.grup.visibilitas}</h2>
          <div className={styles.body}>
            <h3>{detail.topik}</h3>
            <p>{detail.grup.nama}</p>
            <p>{formatTanggalMeja.format(mulai)} · {formatJamMeja.format(mulai)} WIB{detail.lokasi.tingkat === "persis" && ` · ${detail.lokasi.tempat.nama}`}</p>
            <p role="status">Meja sudah tampil di agenda Grup pada pratinjau ini.</p>
          </div>
        </section>
        <div className={styles.stack}>
          <button type="button" className={styles.primary} onClick={() => setLayar("rundown")}>Buka rundown Host</button>
          <Link className={styles.secondary} href={`/meja/${detail.id}`}>Lihat detail Meja</Link>
          <button type="button" className={styles.secondary} onClick={() => setLayar("qr")}>QR kedatangan</button>
          {detail.status === "terjadwal" && <button type="button" className={styles.secondary} onClick={() => setLayar("batal")}>Batalkan Meja</button>}
          <Link className={styles.secondary} href="/peta">Lihat di Peta</Link>
        </div>
      </div>
    </div>
  );
}

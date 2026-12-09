import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useState, type FormEvent } from "react";
import { AktivitasRundown } from "@/contracts/enums";
import { SegmenRencana } from "@/contracts/meja";
import { AiRundownBody, AiRundownRespons } from "@/contracts/moderasi";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import {
  butuhTopikChallenge, formatJamMeja, formatTanggalMeja, labelAktivitas, MAKS_MENIT_RUNDOWN,
  totalMenitRundown, type SegmenDraft,
} from "../../_meja/jadwal-meja";
import styles from "./buka-meja.module.css";

type AturRundownProps = {
  awal: SegmenDraft[];
  durasiMandiri: number;
  mapel: string;
  topik: string;
  onUbahMapel: (nilai: string) => void;
  onUbahTopik: (nilai: string) => void;
  suasana: string;
  mulai: number;
  accessToken?: string; // diisi = mode sungguhan: saran diminta ke AI lewat POST /api/ai/rundown
  onSimpan: (segmen: SegmenDraft[]) => void;
};

function saranRundownContoh(topik: string, suasana: string, durasi: number): SegmenDraft[] {
  const contoh = [
    { aktivitas: "diskusi", topik, catatan: "Bahas tujuan belajar dan contoh bersama." },
    { aktivitas: "belajar_mandiri", topik: null, catatan: "Kerjakan latihan secara mandiri." },
    { aktivitas: "bedah_soal", topik, catatan: "Bahas hasil latihan dan pertanyaan yang tersisa." },
  ] as const;
  const banyak = Math.min(contoh.length, Math.floor(durasi / 5));
  return contoh.slice(0, banyak).map((item, index) => ({
    ...item,
    id: crypto.randomUUID(),
    durasiRencanaMenit: Math.floor(durasi / banyak) + Number(index < durasi % banyak),
    catatan: index === 0 && suasana ? `Sesuaikan diskusi dengan suasana: ${suasana}.` : item.catatan,
  }));
}

export function RingkasanWaktuRencana({ mulai, total }: { mulai: number; total: number }) {
  const selesai = Number.isFinite(mulai) ? new Date(mulai + total * 60_000) : null;
  const lintasHari = selesai && formatTanggalMeja.format(selesai) !== formatTanggalMeja.format(new Date(mulai));
  return (
    <div className={styles.summary} aria-live="polite">
      <strong>Total rencana {total || "–"} menit</strong>
      {selesai && total > 0 && (
        <p>Perkiraan selesai {lintasHari && `${formatTanggalMeja.format(selesai)} · `}{formatJamMeja.format(selesai)} WIB.</p>
      )}
      {total > MAKS_MENIT_RUNDOWN && <p>Total durasi susunan kegiatan maksimal 12 jam.</p>}
    </div>
  );
}

export function AturRundown({
  awal, durasiMandiri, mapel, topik, onUbahMapel, onUbahTopik, suasana, mulai, accessToken, onSimpan,
}: AturRundownProps) {
  const [manual, setManual] = useState(awal);
  const [ai, setAi] = useState<SegmenDraft[] | null>(null);
  const [durasiAi, setDurasiAi] = useState(Math.min(MAKS_MENIT_RUNDOWN, Math.max(15, totalMenitRundown(awal) || durasiMandiri)));
  const [error, setError] = useState("");
  const [errorAi, setErrorAi] = useState("");
  const [membuatSaran, setMembuatSaran] = useState(false);
  const daftar = ai ?? manual;
  const total = daftar.length === 0 ? durasiMandiri : totalMenitRundown(daftar);

  function ubah(berikut: SegmenDraft[]) {
    if (ai) setAi(berikut);
    else setManual(berikut);
    setError("");
  }

  function edit(index: number, nilai: Partial<SegmenDraft>) {
    ubah(daftar.map((item, i) => i === index ? { ...item, ...nilai } : item));
  }

  function pindah(index: number, arah: -1 | 1) {
    const berikut = [...daftar];
    const tujuan = index + arah;
    [berikut[index], berikut[tujuan]] = [berikut[tujuan], berikut[index]];
    ubah(berikut);
  }

  async function buatSaran(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (membuatSaran) return;
    const body = AiRundownBody.safeParse({
      mapel, topik, durasiMenit: durasiAi, suasana: suasana.trim() || undefined,
    });
    if (!body.success) {
      setErrorAi(!mapel.trim() || !topik.trim()
        ? "Isi mata pelajaran dan topik untuk membuat saran."
        : "Periksa mata pelajaran, topik, durasi, dan suasana Meja.");
      return;
    }
    setErrorAi("");
    setError("");
    if (!accessToken) {
      setAi(saranRundownContoh(body.data.topik, body.data.suasana ?? "", body.data.durasiMenit));
      return;
    }
    setMembuatSaran(true);
    try {
      const { segmen } = await requestMeja("/api/ai/rundown", AiRundownRespons, {
        token: accessToken, method: "POST",
        body: body.data,
      });
      setAi(segmen.map((item) => ({ ...item, id: crypto.randomUUID() })));
    } catch (e) {
      setErrorAi(pesanGagal(e));
    } finally {
      setMembuatSaran(false);
    }
  }

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (total > MAKS_MENIT_RUNDOWN) return;
    const hasil = [];
    for (const item of daftar) {
      const topik = butuhTopikChallenge(item.aktivitas) ? item.topik?.trim() || null : null;
      const data = SegmenRencana.safeParse({ ...item, catatan: item.catatan?.trim() || null });
      if (!data.success || (butuhTopikChallenge(item.aktivitas) && !topik)) {
        setError("Periksa durasi tiap segmen dan isi Topik tantangan.");
        return;
      }
      hasil.push({ ...data.data, id: item.id, topik });
    }
    onSimpan(hasil);
  }

  return (
    <div className={styles.rundownLayout}>
      <aside className={styles.stack} aria-label="Saran otomatis dan perkiraan waktu">
        <RingkasanWaktuRencana mulai={mulai} total={total} />
        <section className="retro-panel" aria-labelledby="judul-ai-rundown">
          <h2 className="panel-title" id="judul-ai-rundown">Saran susunan kegiatan otomatis</h2>
          {ai ? (
            <div className={styles.aiBody}>
              <TombolNavigasi onClick={() => { setAi(null); setError(""); }}>Kembali ke susunan kegiatan manual</TombolNavigasi>
            </div>
          ) : (
            <form className={styles.aiBody} onSubmit={(event) => void buatSaran(event)}>
              <label className={styles.field}>Mata pelajaran
                <input type="text" required maxLength={60} value={mapel} disabled={membuatSaran}
                  onChange={(event) => { onUbahMapel(event.target.value); setErrorAi(""); }} />
              </label>
              <label className={styles.field}>Topik
                <input type="text" required maxLength={120} value={topik} disabled={membuatSaran}
                  onChange={(event) => { onUbahTopik(event.target.value); setErrorAi(""); }} />
              </label>
              <label className={styles.field}>Durasi rencana (menit)
                <input type="number" required min={15} max={MAKS_MENIT_RUNDOWN} value={durasiAi || ""} disabled={membuatSaran}
                  onChange={(event) => { setDurasiAi(Number(event.target.value)); setErrorAi(""); }} />
              </label>
              {errorAi && <p className={styles.error} role="alert">{errorAi}</p>}
              <button type="submit" className={styles.primary} disabled={membuatSaran}>
                {membuatSaran ? "Membuat saran…" : "Buat saran susunan kegiatan otomatis"}
              </button>
              <p className={styles.hint}>{accessToken ? "Tinjau dan ubah saran otomatis sebelum disimpan." : "Draf contoh untuk pratinjau."}</p>
            </form>
          )}
        </section>
      </aside>
      <section className="retro-panel" aria-labelledby="judul-atur-rundown">
        <h2 className="panel-title" id="judul-atur-rundown">{ai ? "Usulan otomatis · Belum disimpan" : "Daftar segmen"}</h2>
        <form className={styles.body} onSubmit={simpan}>
          {ai && <p className={styles.summary} role="status">Tinjau dan sesuaikan draf. Konten tantangan disiapkan setelah Meja terbit.</p>}
          {daftar.length === 0 ? (
            <p>Tanpa susunan kegiatan, Meja memakai satu segmen Belajar mandiri selama {durasiMandiri || "–"} menit.</p>
          ) : (
            <ol className={styles.segmentEditor}>
              {daftar.map((item, index) => (
                <li key={item.id}>
                  <fieldset className={styles.stack}>
                    <legend><span className={styles.step}>{index + 1}</span> {labelAktivitas[item.aktivitas]}</legend>
                    <div className={styles.pair}>
                      <label className={styles.field}>Aktivitas
                        <select value={item.aktivitas} onChange={(event) => {
                          const aktivitas = AktivitasRundown.parse(event.target.value);
                          edit(index, { aktivitas, topik: butuhTopikChallenge(aktivitas) ? item.topik : null });
                        }}>
                          {AktivitasRundown.options.map(aktivitas => (
                            <option key={aktivitas} value={aktivitas}>{labelAktivitas[aktivitas]}</option>
                          ))}
                        </select>
                      </label>
                      <label className={styles.field}>Durasi (menit)
                        <input type="number" min={5} max={240} required value={item.durasiRencanaMenit || ""}
                          onChange={(event) => edit(index, { durasiRencanaMenit: Number(event.target.value) })} />
                      </label>
                    </div>
                    {butuhTopikChallenge(item.aktivitas) && (
                      <label className={styles.field}>Topik tantangan
                        <input required maxLength={120} value={item.topik ?? ""}
                          placeholder="Kosakata untuk mendeskripsikan tempat"
                          onChange={(event) => edit(index, { topik: event.target.value })} />
                      </label>
                    )}
                    <label className={styles.field}>Catatan <span className={styles.hint}>Opsional</span>
                      <textarea rows={2} maxLength={200} value={item.catatan ?? ""}
                        onChange={(event) => edit(index, { catatan: event.target.value })} />
                    </label>
                    <div className={styles.segmentActions}>
                      <button type="button" disabled={index === 0} onClick={() => pindah(index, -1)} aria-label={`Naikkan segmen ${index + 1}`}>Naik</button>
                      <button type="button" disabled={index === daftar.length - 1} onClick={() => pindah(index, 1)} aria-label={`Turunkan segmen ${index + 1}`}>Turun</button>
                      <button type="button" onClick={() => ubah(daftar.filter(entry => entry.id !== item.id))} aria-label={`Hapus segmen ${index + 1}`}>Hapus</button>
                    </div>
                  </fieldset>
                </li>
              ))}
            </ol>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.secondary} disabled={daftar.length >= 20}
              onClick={() => ubah([...daftar, { id: crypto.randomUUID(), aktivitas: "diskusi", durasiRencanaMenit: 30, catatan: null, topik: null }])}
            >+ Tambah segmen</button>
            <button type="submit" className={styles.primary} disabled={total > MAKS_MENIT_RUNDOWN}>Simpan susunan kegiatan</button>
          </div>
        </form>
      </section>

    </div>
  );
}

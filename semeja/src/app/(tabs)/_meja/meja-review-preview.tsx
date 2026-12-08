"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ReviewBody, type ReviewMeja } from "@/contracts/meja";
import { durasiBelajar } from "../_study/preview-data";
import { useStudyPreview } from "../_study/study-preview";
import { mejaDiblokir, useGrupPreview } from "../grup/_ui/grup-preview-store";
import { formatJamMeja, formatTanggalMeja, labelAktivitas } from "./jadwal-meja";
import { bisaKelolaMeja } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import { buatReviewContoh, profilPesertaDemo } from "./review-meja-data";
import { QuizMejaPreview } from "./quiz-meja-preview";
import styles from "./review-meja.module.css";

type Editor = "catatan" | "refleksi";

function GrafikSegmen({ segmen }: { segmen: ReviewMeja["perSegmen"] }) {
  const batas = Math.max(1, ...segmen.map((item) => Math.max(item.rencanaDetik, item.realitaDetik ?? 0)));
  return (
    <section className="retro-panel" aria-labelledby="review-grafik-title">
      <h2 id="review-grafik-title" className="panel-title">Rencana vs realisasi per segmen</h2>
      <div className={styles.body}>
        {segmen.length > 0 ? (
          <>
            <div className={styles.legend}>
              <span><i className={styles.plan} aria-hidden="true" /> Rencana</span>
              <span><i className={styles.actual} aria-hidden="true" /> Realisasi</span>
            </div>
            <ul className={styles.chart}>
              {segmen.map((item, index) => (
                <li className={styles.chartRow} key={index}>
                  <div className={styles.chartLabels}>
                    <strong>{labelAktivitas[item.aktivitas]}</strong>
                    <span>{durasiBelajar(item.rencanaDetik)} / {item.realitaDetik === null ? "Dilewati" : durasiBelajar(item.realitaDetik)}</span>
                  </div>
                  {item.catatan && <p className={styles.hint}>{item.catatan}</p>}
                  <div className={styles.chartBars} aria-hidden="true">
                    <span className={styles.plan} style={{ width: `${item.rencanaDetik / batas * 100}%` }} />
                    {item.realitaDetik !== null && <span className={styles.actual} style={{ width: `${item.realitaDetik / batas * 100}%` }} />}
                  </div>
                </li>
              ))}
            </ul>
          </>
        ) : <p>Sesi ini tidak memiliki segmen belajar.</p>}
        <p className={styles.hint}>Durasi belajar dihitung di luar jeda dan istirahat.</p>
      </div>
    </section>
  );
}

function EditorReview({ editor, topik, awal, onBack, onSave }: {
  editor: Editor;
  topik: string;
  awal: string;
  onBack: () => void;
  onSave: (input: string) => void;
}) {
  const [error, setError] = useState("");
  const judul = useRef<HTMLHeadingElement>(null);
  const refleksi = editor === "refleksi";
  const maxLength = refleksi ? 200 : 2000;

  useEffect(() => { judul.current?.focus(); }, []);

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = String(new FormData(event.currentTarget).get("isi") ?? "").trim();
    const hasil = ReviewBody.safeParse(refleksi ? { kalimat: input } : { catatanHost: input });
    if (!hasil.success) {
      setError(refleksi ? "Tulis satu kalimat pemahaman hingga 200 karakter." : "Isi catatan Host hingga 2.000 karakter.");
      return;
    }
    onSave(input);
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali ke Review</button>
      <div className={styles.heading}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{refleksi ? "Refleksi Meja" : "Catatan Host"}</h1>
        <p>{topik}</p>
      </div>
      <section className={`retro-panel ${styles.editor}`}>
        <h2 className="panel-title">{refleksi ? "Pemahaman peserta" : "Catatan sesi"}</h2>
        <form className={styles.body} onSubmit={simpan}>
          <div className={styles.field}>
            <label htmlFor="review-editor-isi">{refleksi ? "Satu kalimat pemahamanmu" : "Catatan Host"}</label>
            <textarea id="review-editor-isi" name="isi" rows={5} maxLength={maxLength} required defaultValue={awal}
              placeholder={refleksi ? "Aku belajar bahwa…" : "Apa yang perlu peserta ingat dari sesi ini?"}
            />
          </div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button type="submit" className={styles.primary}>{refleksi ? "Simpan refleksi" : "Simpan catatan"}</button>
        </form>
      </section>
    </div>
  );
}

export function MejaReviewPreview({ id }: { id: string }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const { diblokir, groups } = useGrupPreview();
  const { profil } = useStudyPreview();
  const [demo, setDemo] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const sesi = semuaMeja.find((item) => item.detail.id === id);
  const grup = groups.find(item => item.detail.id === sesi?.grup.id);
  const anggota = grup?.detail.saya.isAnggota ?? sesi?.detail.keanggotaan.isAnggota;

  if (!sesi || mejaDiblokir(sesi.detail, diblokir) || (sesi.detail.grup.visibilitas === "privat" && !anggota)) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Review tidak tersedia</h1>
        <p className="empty-panel">Buka Riwayat untuk memilih Meja yang bisa kamu lihat.</p>
        <Link className={styles.back} href="/profil/riwayat">← Riwayat Meja</Link>
      </div>
    );
  }

  const meja = sesi.detail;
  const review = buatReviewContoh(sesi, profil, demo);
  if (!review) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Review belum tersedia</h1>
        <p className="empty-panel">Review terbuka setelah Meja berakhir.</p>
        <Link className={styles.back} href={`/meja/${id}`}>← Kembali ke detail Meja</Link>
      </div>
    );
  }

  const tanggal = new Date(meja.mulaiRencana);
  const host = meja.saya.isHost && !demo;
  const selesai = review.status === "selesai";
  const bolehRefleksi = selesai && (demo ? Boolean(sesi.pesertaDemo) : Boolean(meja.saya.checkinAt));
  const idPenulis = demo ? profilPesertaDemo.id : profil.id;
  const refleksiSaya = review.kalimat.find((item) => item.profil.id === idPenulis)?.kalimat;
  const bisaGantiTampilan = bisaKelolaMeja(meja) && Boolean(sesi.pesertaDemo);
  const bolehLihatHasilQuiz = selesai && ((bisaKelolaMeja(meja) && !demo) || bolehRefleksi);
  const quizTerpilih = review.quiz.find(item => item.segmenId === quizId);

  if (quizTerpilih && bolehLihatHasilQuiz) {
    return <QuizMejaPreview key={quizTerpilih.segmenId} mejaId={id} segmenId={quizTerpilih.segmenId} demo={demo}
      labelKembali="← Kembali ke Review Meja" onBack={() => setQuizId(null)} />;
  }

  if (editor && selesai && (editor === "catatan" ? host : bolehRefleksi)) {
    return <EditorReview key={editor} editor={editor} topik={meja.topik}
      awal={editor === "catatan" ? review.catatanHost ?? "" : refleksiSaya ?? ""}
      onBack={() => setEditor(null)}
      onSave={(isi) => {
        ubahMeja(id, (current) => {
          if (current.detail.status !== "selesai") return current;
          if (editor === "catatan") return current.detail.saya.isHost && !demo ? { ...current, catatanHost: isi } : current;
          if (demo) return current.pesertaDemo ? { ...current, kalimatDemo: isi } : current;
          return current.detail.saya.checkinAt ? { ...current, kalimatSaya: isi } : current;
        });
        setPesan(editor === "catatan" ? "Catatan Host tersimpan." : "Refleksi tersimpan.");
        setEditor(null);
      }}
    />;
  }

  return (
    <div className={styles.page}>
      <Link className={styles.back} href="/profil/riwayat">← Riwayat Meja</Link>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Review Meja</p>
        <h1 className="page-title">{meja.topik}</h1>
        <p>{selesai ? "Selesai" : "Dibatalkan"} · {meja.grup.nama} · {formatTanggalMeja.format(tanggal)}, {formatJamMeja.format(tanggal)} WIB</p>
      </header>
      {bisaGantiTampilan && selesai && (
        <div className={styles.switcher} role="group" aria-label="Tampilan Review">
          <button type="button" aria-pressed={!demo} onClick={() => { setDemo(false); setPesan(""); }}>{meja.saya.isHost ? "Review Host" : "Review co-host"}</button>
          <button type="button" aria-pressed={demo} onClick={() => { setDemo(true); setPesan(""); }}>Peserta demo</button>
        </div>
      )}

      {selesai ? (
        <>
          <dl className={styles.stats} aria-label="Ringkasan Review Meja">
            <div><dt>Hadir</dt><dd>{review.jumlahHadir} orang</dd></div>
            <div>
              <dt>Rencana / realisasi</dt>
              <dd className={styles.timePair}>
                <span>{durasiBelajar(review.rencanaDetik)}</span>
                <span className={styles.divider} aria-hidden="true">/</span>
                <span>{durasiBelajar(review.realisasiDetik)}</span>
              </dd>
            </div>
            <div><dt>Belajar bersama</dt><dd>{durasiBelajar(review.totalBersamaDetik)}</dd></div>
          </dl>
          {review.waktuSayaDetik !== null && <p className={styles.personal}>Kamu belajar {durasiBelajar(review.waktuSayaDetik)}</p>}
          {pesan && <p role="status" className={styles.personal}>{pesan}</p>}
          <div className={styles.columns}>
            <div className={styles.side}>
              <GrafikSegmen segmen={review.perSegmen} />
              {bolehLihatHasilQuiz && review.quiz.length > 0 && (
                <section className="retro-panel" aria-labelledby="review-quiz-title">
                  <h2 id="review-quiz-title" className="panel-title">Hasil Quiz</h2>
                  <ul className={`${styles.body} ${styles.quizSegments}`}>
                    {review.quiz.map((item) => {
                      const segmen = meja.segmen.find(itemSegmen => itemSegmen.id === item.segmenId);
                      if (!segmen) return null;
                      const ringkasan = segmen.status === "dilewati" ? "Dilewati" : item.skorSaya !== null
                        ? `${item.skorSaya} / ${item.totalSoal} benar` : `${item.totalSoal} soal`;
                      return (
                        <li key={item.segmenId}>
                          <button type="button" className={styles.quizSegment} onClick={() => setQuizId(item.segmenId)}>
                            <strong>Quiz segmen {segmen.urutan}{segmen.topik && ` · ${segmen.topik}`}</strong>
                            <span>{ringkasan}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </div>
            <div className={styles.side}>
              <section className="retro-panel" aria-labelledby="review-catatan-title">
                <h2 id="review-catatan-title" className="panel-title">Catatan Host</h2>
                <div className={styles.body}>
                  <p className={styles.noteText}>{review.catatanHost || "Belum ada catatan Host."}</p>
                  {host && <button type="button" className={styles.secondary} onClick={() => { setPesan(""); setEditor("catatan"); }}>
                    {review.catatanHost ? "Ubah catatan Host" : "Tulis catatan Host"}
                  </button>}
                </div>
              </section>
              <section className="retro-panel" aria-labelledby="review-refleksi-title">
                <h2 id="review-refleksi-title" className="panel-title">Refleksi peserta</h2>
                <div className={styles.body}>
                  {review.kalimat.length ? (
                    <ul className={styles.notes}>
                      {review.kalimat.map(({ profil: penulis, kalimat }) => (
                        <li key={penulis.id}>
                          <strong>{penulis.id === idPenulis ? "Refleksi kamu" : penulis.nama}</strong>
                          <p className={styles.noteText}>{kalimat}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p>Belum ada refleksi peserta.</p>}
                  {bolehRefleksi && <button type="button" className={styles.primary} onClick={() => { setPesan(""); setEditor("refleksi"); }}>
                    {refleksiSaya ? "Ubah refleksi" : "Tulis satu kalimat refleksi"}
                  </button>}
                </div>
              </section>
              {review.pesertaHadir.length > 0 && (
                <section className="retro-panel" aria-labelledby="review-peserta-title">
                  <h2 id="review-peserta-title" className="panel-title">Peserta yang hadir</h2>
                  <ul className={`${styles.body} ${styles.participants}`}>
                    {review.pesertaHadir.map((peserta) => <li key={peserta.id}>{peserta.nama}</li>)}
                  </ul>
                </section>
              )}
            </div>
          </div>
        </>
      ) : (
        <section className={`retro-panel ${styles.cancelled}`} aria-labelledby="review-batal-title">
          <h2 id="review-batal-title" className="panel-title">Meja dibatalkan</h2>
          <div className={styles.body}><p>{sesi.alasanBatal || "Sesi belajar ini dibatalkan."}</p></div>
        </section>
      )}
      <div className={styles.actions}><Link className={styles.secondary} href="/profil/riwayat">Lihat Riwayat Meja</Link></div>
    </div>
  );
}

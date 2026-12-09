"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { MejaDetail, ReviewBody, ReviewMeja, type Segmen } from "@/contracts/meja";
import { AiRingkasanRespons } from "@/contracts/moderasi";
import { MejaApiError, pesanGagal, requestMeja } from "@/lib/meja-client";
import { durasiBelajar } from "../_study/preview-data";
import { useStudyPreview } from "../_study/study-preview";
import { mejaDiblokir, useGrupPreview } from "../grup/_ui/grup-preview-store";
import { QuizLive } from "./flashcard-quiz-live";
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

/** Dev 5 · Ringkasan materi AI (P2). Tombol hanya muncul kalau `buat` diisi (Host/co-host di Meja asli). */
function RingkasanAi({ ringkasan, buat }: { ringkasan: string | null; buat?: () => Promise<void> }) {
  const [sibuk, setSibuk] = useState(false);
  const [gagal, setGagal] = useState("");
  if (!ringkasan && !buat) return null;

  async function klik() {
    if (!buat) return;
    setSibuk(true);
    setGagal("");
    try {
      await buat();
    } catch (e) {
      setGagal(pesanGagal(e));
    } finally {
      setSibuk(false);
    }
  }

  return (
    <section className="retro-panel" aria-labelledby="review-ai-title">
      <h2 id="review-ai-title" className="panel-title">Ringkasan materi otomatis</h2>
      <div className={styles.body}>
        <p className={styles.noteText}>{ringkasan || "Belum ada ringkasan. pemandu dapat membuatnya dari catatan, refleksi, dan konten tantangan."}</p>
        {gagal && <p role="alert">{gagal}</p>}
        {buat && <button type="button" className={styles.secondary} disabled={sibuk} onClick={() => void klik()}>
          {sibuk ? "Membuat ringkasan…" : ringkasan ? "Buat ulang ringkasan" : "Buat ringkasan otomatis"}
        </button>}
      </div>
    </section>
  );
}

function EditorReview({ editor, topik, awal, onBack, onSave }: {
  editor: Editor;
  topik: string;
  awal: string;
  onBack: () => void;
  onSave: (input: string) => void | Promise<void>;
}) {
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const judul = useRef<HTMLHeadingElement>(null);
  const refleksi = editor === "refleksi";
  const maxLength = refleksi ? 200 : 2000;

  useEffect(() => { judul.current?.focus(); }, []);

  async function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (menyimpan) return;
    const input = String(new FormData(event.currentTarget).get("isi") ?? "").trim();
    const hasil = ReviewBody.safeParse(refleksi ? { kalimat: input } : { catatanHost: input });
    if (!hasil.success) {
      setError(refleksi ? "Tulis satu kalimat pemahaman hingga 200 karakter." : "Isi catatan pemandu hingga 2.000 karakter.");
      return;
    }
    setError("");
    setMenyimpan(true);
    try {
      await onSave(input);
    } catch (e) {
      setError(pesanGagal(e));
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi onClick={onBack} disabled={menyimpan}>Kembali ke Ulasan</TombolNavigasi>
      <div className={styles.heading}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{refleksi ? "Refleksi Meja" : "Catatan pemandu"}</h1>
        <p>{topik}</p>
      </div>
      <section className={`retro-panel ${styles.editor}`}>
        <h2 className="panel-title">{refleksi ? "Pemahaman peserta" : "Catatan sesi"}</h2>
        <form className={styles.body} onSubmit={simpan}>
          <div className={styles.field}>
            <label htmlFor="review-editor-isi">{refleksi ? "Satu kalimat pemahamanmu" : "Catatan pemandu"}</label>
            <textarea id="review-editor-isi" name="isi" rows={5} maxLength={maxLength} required defaultValue={awal}
              placeholder={refleksi ? "Saya belajar bahwa…" : "Apa yang perlu peserta ingat dari sesi ini?"}
            />
          </div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button type="submit" className={styles.primary} disabled={menyimpan}>
            {menyimpan ? "Menyimpan…" : refleksi ? "Simpan refleksi" : "Simpan catatan"}
          </button>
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
  const sesi = semuaMeja.find((item) => item.detail.id === id);
  const grup = groups.find(item => item.detail.id === sesi?.grup.id);
  const anggota = grup?.detail.saya.isAnggota ?? sesi?.detail.keanggotaan.isAnggota;

  if (!sesi) return <MejaReviewLive id={id} />;

  if (mejaDiblokir(sesi.detail, diblokir) || (sesi.detail.grup.visibilitas === "privat" && !anggota)) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Ulasan tidak tersedia</h1>
        <p className="empty-panel">Buka Riwayat untuk memilih Meja yang dapat Anda lihat.</p>
        <TombolNavigasi href="/profil/riwayat">Riwayat Meja</TombolNavigasi>
      </div>
    );
  }

  const meja = sesi.detail;
  const review = buatReviewContoh(sesi, profil, demo);
  if (!review) {
    return (
      <div className={styles.page}>
        <h1 className="page-title">Ulasan belum tersedia</h1>
        <p className="empty-panel">Ulasan terbuka setelah Meja berakhir.</p>
        <TombolNavigasi href={`/meja/${id}`}>Kembali ke detail Meja</TombolNavigasi>
      </div>
    );
  }

  const host = meja.saya.isHost && !demo;
  const selesai = review.status === "selesai";
  const bolehRefleksi = selesai && (demo ? Boolean(sesi.pesertaDemo) : Boolean(meja.saya.checkinAt));
  const idPenulis = demo ? profilPesertaDemo.id : profil.id;
  const bisaGantiTampilan = bisaKelolaMeja(meja) && Boolean(sesi.pesertaDemo);
  const bolehLihatHasilQuiz = selesai && ((bisaKelolaMeja(meja) && !demo) || bolehRefleksi);
  return (
    <TampilanReview key={String(demo)} meja={meja} review={review} idPenulis={idPenulis}
      host={host} bolehRefleksi={bolehRefleksi} bolehLihatHasilQuiz={bolehLihatHasilQuiz}
      alasanBatal={sesi.alasanBatal} hrefKembali="/profil/riwayat" labelKembali="Riwayat Meja"
      pilihanTampilan={bisaGantiTampilan && selesai && (
        <div className={styles.switcher} role="group" aria-label="Tampilan Ulasan">
          <button type="button" aria-pressed={!demo} onClick={() => setDemo(false)}>{meja.saya.isHost ? "Ulasan pemandu" : "Ulasan pendamping pemandu"}</button>
          <button type="button" aria-pressed={demo} onClick={() => setDemo(true)}>Peserta simulasi</button>
        </div>
      )}
      tampilkanQuiz={(segmen, onBack) => <QuizMejaPreview key={segmen.id} mejaId={id} segmenId={segmen.id} demo={demo}
        labelKembali="Kembali ke Ulasan Meja" onBack={onBack} />}
      simpan={(editor, isi) => {
        ubahMeja(id, (current) => {
          if (current.detail.status !== "selesai") return current;
          if (editor === "catatan") return current.detail.saya.isHost && !demo ? { ...current, catatanHost: isi } : current;
          if (demo) return current.pesertaDemo ? { ...current, kalimatDemo: isi } : current;
          return current.detail.saya.checkinAt ? { ...current, kalimatSaya: isi } : current;
        });
      }} />
  );
}

type MuatReview = { meja: MejaDetail; review: ReviewMeja } | { gagal: string; belumSelesai: boolean } | null;

function MejaReviewLive({ id }: { id: string }) {
  const { profil, accessToken } = useStudyPreview();
  const [muat, setMuat] = useState<MuatReview>(null);
  const [ulangan, setUlangan] = useState(0);
  const detailPath = `/meja/${id}`;
  const apiMeja = `/api/meja/${id}`;
  const apiReview = `${apiMeja}/review`;

  useEffect(() => {
    const controller = new AbortController();
    const opsi = { token: accessToken, signal: controller.signal };
    Promise.all([requestMeja(apiReview, ReviewMeja, opsi), requestMeja(apiMeja, MejaDetail, opsi)])
      .then(([review, meja]) => { if (!controller.signal.aborted) setMuat({ meja, review }); })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setMuat({ gagal: pesanGagal(e), belumSelesai: e instanceof MejaApiError && e.code === "MEJA_NOT_EDITABLE" });
        }
      });
    return () => controller.abort();
  }, [accessToken, apiMeja, apiReview, ulangan]);

  if (!muat) return <p role="status" className="empty-panel">Memuat Ulasan Meja…</p>;
  if ("gagal" in muat) {
    return (
      <div className={styles.page}>
        <TombolNavigasi href={detailPath}>Detail Meja</TombolNavigasi>
        <h1 className="page-title">{muat.belumSelesai ? "Ulasan belum tersedia" : "Ulasan tidak dapat dibuka"}</h1>
        <p className="empty-panel" role="alert">{muat.gagal}</p>
        <button type="button" className={styles.secondary} onClick={() => { setMuat(null); setUlangan((n) => n + 1); }}>Coba lagi</button>
      </div>
    );
  }

  const { meja, review } = muat;
  return <TampilanReview meja={meja} review={review} idPenulis={profil.id} host={meja.saya.isHost}
    bolehRefleksi={Boolean(meja.saya.checkinAt)} bolehLihatHasilQuiz={bisaKelolaMeja(meja) || Boolean(meja.saya.checkinAt)}
    alasanBatal={meja.alasanBatal} hrefKembali={detailPath} labelKembali="Detail Meja"
    tampilkanQuiz={(segmen, onBack) => <QuizLive key={segmen.id} meja={meja} segmen={segmen} accessToken={accessToken}
      onBack={onBack} labelKembali="Kembali ke Ulasan Meja" />}
    simpan={async (editor, isi) => {
      const terbaru = await requestMeja(apiReview, ReviewMeja, {
        token: accessToken,
        method: "PATCH",
        body: editor === "catatan" ? { catatanHost: isi } : { kalimat: isi },
      });
      setMuat({ meja, review: terbaru });
    }}
    buatRingkasan={bisaKelolaMeja(meja) ? async () => {
      const { ringkasan } = await requestMeja("/api/ai/summary", AiRingkasanRespons, { token: accessToken, method: "POST", body: { mejaId: id } });
      setMuat({ meja, review: { ...review, ringkasanAi: ringkasan } });
    } : undefined} />;
}

function TampilanReview({ meja, review, idPenulis, host, bolehRefleksi, bolehLihatHasilQuiz, alasanBatal, hrefKembali, labelKembali,
  pilihanTampilan, tampilkanQuiz, simpan, buatRingkasan }: {
  meja: MejaDetail;
  review: ReviewMeja;
  idPenulis: string;
  host: boolean;
  bolehRefleksi: boolean;
  bolehLihatHasilQuiz: boolean;
  alasanBatal?: string | null;
  hrefKembali: string;
  labelKembali: string;
  pilihanTampilan?: ReactNode;
  tampilkanQuiz: (segmen: Segmen, onBack: () => void) => ReactNode;
  simpan: (editor: Editor, isi: string) => void | Promise<void>;
  buatRingkasan?: () => Promise<void>;
}) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [quizId, setQuizId] = useState<string | null>(null);
  const [pesan, setPesan] = useState("");
  const tanggal = new Date(meja.mulaiRencana);
  const selesai = review.status === "selesai";
  const refleksiSaya = review.kalimat.find((item) => item.profil.id === idPenulis)?.kalimat;
  const hasilQuiz = selesai && bolehLihatHasilQuiz ? review.quiz.flatMap((item) => {
    const segmen = meja.segmen.find((s) => s.id === item.segmenId && s.aktivitas === "quiz"
      && (s.status === "selesai" || s.status === "dilewati"));
    return segmen ? [{ item, segmen }] : [];
  }) : [];
  const quizTerpilih = hasilQuiz.find(({ segmen }) => segmen.id === quizId);

  if (quizTerpilih) {
    return tampilkanQuiz(quizTerpilih.segmen, () => setQuizId(null));
  }

  if (editor && selesai && (editor === "catatan" ? host : bolehRefleksi)) {
    return <EditorReview key={editor} editor={editor} topik={meja.topik}
      awal={editor === "catatan" ? review.catatanHost ?? "" : refleksiSaya ?? ""}
      onBack={() => setEditor(null)}
      onSave={async (isi) => {
        await simpan(editor, isi);
        setPesan(editor === "catatan" ? "Catatan pemandu tersimpan." : "Refleksi tersimpan.");
        setEditor(null);
      }}
    />;
  }

  return (
    <div className={styles.page}>
      <TombolNavigasi href={hrefKembali}>{labelKembali}</TombolNavigasi>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Ulasan Meja</p>
        <h1 className="page-title">{meja.topik}</h1>
        <p>{selesai ? "Selesai" : "Dibatalkan"} · {meja.grup.nama} · {formatTanggalMeja.format(tanggal)}, {formatJamMeja.format(tanggal)} WIB</p>
      </header>
      {pilihanTampilan}

      {selesai ? (
        <>
          <dl className={styles.stats} aria-label="Ringkasan Ulasan Meja">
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
          {review.waktuSayaDetik !== null && <p className={styles.personal}>Anda belajar {durasiBelajar(review.waktuSayaDetik)}</p>}
          {pesan && <p role="status" className={styles.personal}>{pesan}</p>}
          <div className={styles.columns}>
            <div className={styles.side}>
              <GrafikSegmen segmen={review.perSegmen} />
              {hasilQuiz.length > 0 && (
                <section className="retro-panel" aria-labelledby="review-quiz-title">
                  <h2 id="review-quiz-title" className="panel-title">Hasil Kuis</h2>
                  <ul className={`${styles.body} ${styles.quizSegments}`}>
                    {hasilQuiz.map(({ item, segmen }) => {
                      const ringkasan = segmen.status === "dilewati" ? "Dilewati" : item.skorSaya !== null
                        ? `${item.skorSaya} / ${item.totalSoal} benar` : `${item.totalSoal} soal`;
                      return <li key={item.segmenId}>
                        <button type="button" className={styles.quizSegment} onClick={() => setQuizId(item.segmenId)}>
                          <strong>Kuis segmen {segmen.urutan}{segmen.topik && ` · ${segmen.topik}`}</strong><span>{ringkasan}</span>
                        </button>
                      </li>;
                    })}
                  </ul>
                </section>
              )}
            </div>
            <div className={styles.side}>
              <RingkasanAi ringkasan={review.ringkasanAi} buat={buatRingkasan} />
              <section className="retro-panel" aria-labelledby="review-catatan-title">
                <h2 id="review-catatan-title" className="panel-title">Catatan pemandu</h2>
                <div className={styles.body}>
                  <p className={styles.noteText}>{review.catatanHost || "Belum ada catatan pemandu."}</p>
                  {host && <button type="button" className={styles.secondary} onClick={() => { setPesan(""); setEditor("catatan"); }}>
                    {review.catatanHost ? "Ubah catatan pemandu" : "Tulis catatan pemandu"}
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
                          <strong>{penulis.id === idPenulis ? "Refleksi Anda" : penulis.nama}</strong>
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
          <div className={styles.body}><p>{alasanBatal || "Sesi belajar ini dibatalkan."}</p></div>
        </section>
      )}
      <div className={styles.actions}><Link className={styles.secondary} href="/profil/riwayat">Lihat Riwayat Meja</Link></div>
    </div>
  );
}

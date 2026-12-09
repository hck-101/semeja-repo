"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useState, type FormEvent } from "react";
import { JawabBody } from "@/contracts/challenge";
import { useStudyPreview } from "../_study/study-preview";
import { bisaKelolaMeja, mejaBerakhir } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import { jawabQuizContoh, skorQuiz } from "./quiz-meja-data";
import styles from "./review-meja.module.css";

export function QuizMejaPreview({ mejaId, segmenId, demo, labelKembali = "Kembali", onBack }: {
  mejaId: string;
  segmenId: string;
  demo: boolean;
  labelKembali?: string;
  onBack: () => void;
}) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const { profil } = useStudyPreview();
  const sesi = semuaMeja.find(({ detail }) => detail.id === mejaId);
  const segmen = sesi?.detail.segmen.find((item) => item.id === segmenId);
  const [pilihan, setPilihan] = useState<Record<string, number>>({});
  if (!sesi || segmen?.aktivitas !== "quiz") return null;

  const { detail, pesertaDemo } = sesi;
  const host = bisaKelolaMeja(detail) && !demo;
  const peserta = demo ? pesertaDemo : detail.saya;
  const berakhir = mejaBerakhir(detail.status);
  const tertutup = segmen.status === "selesai" || segmen.status === "dilewati" || berakhir;
  const quiz = sesi.quiz?.[segmenId];
  const jawaban = quiz ? demo ? quiz.jawabanDemo : quiz.jawabanSaya : {};
  const bisaJawab = Boolean(peserta?.checkinAt && !peserta.pulangAt) && segmen.status === "berjalan" && !berakhir;
  const bolehHasil = detail.status !== "dibatalkan" && (host || Boolean(peserta?.checkinAt));
  const papan = quiz && tertutup && bolehHasil && segmen.mulaiAt ? [
    ...(detail.saya.checkinAt ? [{ id: profil.id, nama: profil.nama, skor: skorQuiz(quiz, false) }] : []),
    ...(pesertaDemo ? [{ id: "demo", nama: "Peserta simulasi", skor: skorQuiz(quiz, true) }] : []),
  ].sort((a, b) => b.skor - a.skor) : [];
  const judul = tertutup ? "Hasil Kuis" : "Kuis Meja";

  function jawab(event: FormEvent<HTMLFormElement>, soalId: string) {
    event.preventDefault();
    const hasil = JawabBody.safeParse({ soalId, pilihan: pilihan[soalId] });
    if (!hasil.success || !bisaJawab) return;
    ubahMeja(mejaId, (current) => jawabQuizContoh(current, segmenId, soalId, hasil.data.pilihan, demo));
  }

  return (
    <div className={styles.page} data-aksen="challenge">
      <TombolNavigasi onClick={onBack}>{labelKembali}</TombolNavigasi>
      <header className={styles.heading}>
        <h1 className="page-title">{judul}</h1>
        <p>{segmen.topik || detail.topik} · Segmen {segmen.urutan}</p>
      </header>
      {tertutup && !bolehHasil ? <p className="empty-panel">Hasil Kuis tidak tersedia.</p>
        : !quiz ? <p className="empty-panel">Belum ada soal Kuis pada segmen ini.</p> : tertutup ? (
        <div className={styles.columns}>
          <section className="retro-panel" aria-labelledby="quiz-score-title">
            <h2 className="panel-title" id="quiz-score-title">Skor peserta</h2>
            <div className={styles.body}>
              {papan.length ? (
                <ol className={styles.quizList}>
                  {papan.map((item) => (
                    <li key={item.id}><strong>{item.nama}</strong> · {item.skor} / {quiz.soal.length} benar</li>
                  ))}
                </ol>
              ) : <p>{segmen.mulaiAt ? "Belum ada skor peserta." : "Segmen ini ditutup sebelum Kuis dimulai."}</p>}
            </div>
          </section>
          <section className="retro-panel" aria-labelledby="quiz-explanations-title">
            <h2 className="panel-title" id="quiz-explanations-title">Pembahasan soal</h2>
            <ol className={`${styles.body} ${styles.quizList}`}>
              {quiz.soal.map((item) => (
                <li key={item.id}>
                  <strong>{item.pertanyaan}</strong>
                  {peserta?.checkinAt && segmen.mulaiAt && <p>Jawaban Anda · {item.pilihan[jawaban[item.id]] ?? "Belum dijawab"}</p>}
                  <p>Jawaban benar · {item.pilihan[item.jawabanBenar]}</p>
                  {item.pembahasan && <p>{item.pembahasan}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : (
        <>
          {host && (
            <section className="retro-panel" aria-labelledby="quiz-progress-title">
              <h2 className="panel-title" id="quiz-progress-title">Jawaban peserta</h2>
              <div className={styles.body}>
                {(detail.saya.checkinAt || pesertaDemo) ? (
                  <ul className={styles.quizList}>
                    {detail.saya.checkinAt && <li><strong>{profil.nama}</strong> · {Object.keys(quiz.jawabanSaya).length} / {quiz.soal.length} soal dijawab</li>}
                    {pesertaDemo && <li><strong>Peserta simulasi</strong> · {Object.keys(quiz.jawabanDemo).length} / {quiz.soal.length} soal dijawab</li>}
                  </ul>
                ) : <p>Belum ada peserta yang mengonfirmasi kehadiran.</p>}
                <p>Skor dan pembahasan tersedia saat segmen Kuis ditutup.</p>
              </div>
            </section>
          )}
          {bisaJawab ? (
            <>
              <p className={styles.personal} role="status">{Object.keys(jawaban).length} dari {quiz.soal.length} soal dijawab</p>
              {quiz.soal.map((item) => (
                <section className="retro-panel" key={item.id}>
                  <h2 className="panel-title">Soal {item.urutan}</h2>
                  <form className={styles.body} onSubmit={(event) => jawab(event, item.id)}>
                    <fieldset className={styles.options} disabled={jawaban[item.id] !== undefined}>
                      <legend>{item.pertanyaan}</legend>
                      {item.pilihan.map((opsi, index) => (
                        <label key={index}>
                          <input type="radio" name={item.id} checked={(jawaban[item.id] ?? pilihan[item.id]) === index}
                            onChange={() => setPilihan({ ...pilihan, [item.id]: index })}
                          />
                          {opsi}
                        </label>
                      ))}
                    </fieldset>
                    {jawaban[item.id] !== undefined
                      ? <p>Jawaban tersimpan. Hasil muncul setelah segmen ditutup.</p>
                      : <button type="submit" className={styles.primary} disabled={pilihan[item.id] === undefined}>Kirim jawaban</button>}
                  </form>
                </section>
              ))}
            </>
          ) : <p className="empty-panel">Peserta yang telah mengonfirmasi kehadiran dapat menjawab saat segmen Kuis berlangsung.</p>}
        </>
      )}
    </div>
  );
}

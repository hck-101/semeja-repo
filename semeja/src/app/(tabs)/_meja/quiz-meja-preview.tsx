"use client";

import { useState, type FormEvent } from "react";
import { JawabBody, SimpanQuizBody, type Soal, type SoalInput } from "@/contracts/challenge";
import { useStudyPreview } from "../_study/study-preview";
import { bisaKelolaMeja, mejaBerakhir } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import { drafQuizContoh, jawabQuizContoh, simpanQuizContoh, skorQuiz } from "./quiz-meja-data";
import styles from "./review-meja.module.css";

type FormSoal = { id: number; pertanyaan: string; pilihan: string; jawabanBenar: number; pembahasan: string };

function drafForm(soal: SoalInput, id: number): FormSoal {
  return { ...soal, id, pilihan: soal.pilihan.join("\n"), pembahasan: soal.pembahasan ?? "" };
}

function EditorQuiz({ awal, onSave }: { awal: Soal[]; onSave: (soal: Soal[]) => void }) {
  const [soal, setSoal] = useState(() => (awal.length ? awal : drafQuizContoh).map(drafForm));
  const [idBerikutnya, setIdBerikutnya] = useState(soal.length);
  const [error, setError] = useState("");

  function ubah(id: number, nilai: Partial<Omit<FormSoal, "id">>) {
    setSoal((current) => current.map((item) => item.id === id ? { ...item, ...nilai } : item));
  }

  function simpan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const hasil = SimpanQuizBody.safeParse({
      soal: soal.map(({ pertanyaan, pilihan, jawabanBenar, pembahasan }) => ({
        pertanyaan: pertanyaan.trim(),
        pilihan: pilihan.split("\n").map((opsi) => opsi.trim()).filter(Boolean),
        jawabanBenar,
        pembahasan: pembahasan.trim() || null,
      })),
    });
    if (!hasil.success) {
      setError("Isi pertanyaan, tulis 2–4 pilihan per soal, dan cek nomor jawaban benar.");
      return;
    }
    onSave(hasil.data.soal.map((item, index) => ({ ...item, id: crypto.randomUUID(), urutan: index + 1 })));
  }

  return (
    <form className={styles.side} onSubmit={simpan}>
      {soal.map((item, index) => (
        <fieldset key={item.id} className={`retro-panel ${styles.quizFieldset}`}>
          <legend className="panel-title">Soal {index + 1}</legend>
          <div className={styles.body}>
            <label className={styles.field}>Pertanyaan
              <textarea rows={2} required maxLength={500} value={item.pertanyaan} onChange={(event) => ubah(item.id, { pertanyaan: event.target.value })} />
            </label>
            <label className={styles.field}>Pilihan, satu per baris
              <textarea rows={4} required maxLength={803} value={item.pilihan} onChange={(event) => ubah(item.id, { pilihan: event.target.value })} />
            </label>
            <label className={styles.field}>Nomor jawaban benar
              <select value={item.jawabanBenar} onChange={(event) => ubah(item.id, { jawabanBenar: Number(event.target.value) })}>
                {[1, 2, 3, 4].map((nomor) => <option key={nomor} value={nomor - 1}>{nomor}</option>)}
              </select>
            </label>
            <label className={styles.field}>Pembahasan (opsional)
              <textarea rows={2} maxLength={1000} value={item.pembahasan} onChange={(event) => ubah(item.id, { pembahasan: event.target.value })} />
            </label>
            {soal.length > 1 && <button type="button" className={styles.secondary} onClick={() => setSoal(soal.filter((entry) => entry.id !== item.id))}>Hapus soal {index + 1}</button>}
          </div>
        </fieldset>
      ))}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        {soal.length < 30 && (
          <button type="button" className={styles.secondary} onClick={() => {
            setSoal([...soal, { id: idBerikutnya, pertanyaan: "", pilihan: "", jawabanBenar: 0, pembahasan: "" }]);
            setIdBerikutnya(idBerikutnya + 1);
          }}>Tambah soal</button>
        )}
        <button type="submit" className={styles.primary}>Simpan Quiz</button>
      </div>
    </form>
  );
}

export function QuizMejaPreview({ mejaId, segmenId, demo, onBack }: { mejaId: string; segmenId: string; demo: boolean; onBack: () => void }) {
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
  const bisaJawab = !host && Boolean(peserta?.checkinAt && !peserta.pulangAt) && segmen.status === "berjalan" && !berakhir;
  const papan = quiz && tertutup && detail.status !== "dibatalkan" ? [
    ...(detail.saya.checkinAt ? [{ id: profil.id, nama: profil.nama, skor: skorQuiz(quiz, false) }] : []),
    ...(pesertaDemo ? [{ id: "demo", nama: "Peserta demo", skor: skorQuiz(quiz, true) }] : []),
  ].sort((a, b) => b.skor - a.skor) : [];
  const judul = tertutup ? "Hasil Quiz" : host ? "Siapkan Quiz" : "Quiz Meja";

  function jawab(event: FormEvent<HTMLFormElement>, soalId: string) {
    event.preventDefault();
    const hasil = JawabBody.safeParse({ soalId, pilihan: pilihan[soalId] });
    if (!hasil.success || !bisaJawab) return;
    ubahMeja(mejaId, (current) => jawabQuizContoh(current, segmenId, soalId, hasil.data.pilihan, demo));
  }

  return (
    <div className={styles.page}>
      <button type="button" className={styles.back} onClick={onBack}>← Kembali</button>
      <header className={styles.heading}>
        <h1 className="page-title">{judul}</h1>
        <p>{detail.topik} · Segmen {segmen.urutan}</p>
      </header>
      {host && segmen.status === "menunggu" && !berakhir ? (
        <EditorQuiz awal={quiz?.soal ?? []} onSave={(soal) => {
          ubahMeja(mejaId, (current) => simpanQuizContoh(current, segmenId, soal));
          onBack();
        }} />
      ) : !quiz ? <p className="empty-panel">Belum ada soal Quiz pada segmen ini.</p> : tertutup ? (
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
              ) : <p>Belum ada skor peserta.</p>}
            </div>
          </section>
          <section className="retro-panel" aria-labelledby="quiz-explanations-title">
            <h2 className="panel-title" id="quiz-explanations-title">Pembahasan soal</h2>
            <ol className={`${styles.body} ${styles.quizList}`}>
              {quiz.soal.map((item) => (
                <li key={item.id}>
                  <strong>{item.pertanyaan}</strong>
                  <p>Jawaban benar · {item.pilihan[item.jawabanBenar]}</p>
                  {item.pembahasan && <p>{item.pembahasan}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : host ? (
        <p className="empty-panel">Soal terkunci sejak segmen dimulai · {quiz.soal.length} soal.</p>
      ) : bisaJawab ? (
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
      ) : <p className="empty-panel">Peserta yang check-in bisa menjawab saat segmen Quiz berlangsung.</p>}
    </div>
  );
}

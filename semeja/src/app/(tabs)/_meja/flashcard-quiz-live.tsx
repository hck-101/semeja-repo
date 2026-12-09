"use client";

// Dev 5 · Flashcard & Quiz dengan data sungguhan di halaman Meja.
// Pola sama dengan challenge-live.tsx (Presentasi) dan editor-bedah-diskusi-live.tsx.

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { z } from "zod";
import { GenerateKontenRespons, HasilQuiz, JawabRespons, KontenSegmen, SimpanFlashcardBody, SimpanQuizBody, type Soal, type SoalPeserta } from "@/contracts/challenge";
import { dengarMeja, pesanGagal, requestMeja } from "@/lib/meja-client";
import { EditorKartu, EditorQuiz } from "./challenge-editor";
import { GagalKonten, HalamanKonten, type PropsSegmen } from "./challenge-live";
import { FlashcardPreview } from "./flashcard-preview";
import { alasanKontenTerkunci } from "./jadwal-meja";
import { useWaktuMeja } from "./use-waktu-meja";
import styles from "./review-meja.module.css";

type Muat<T> = { data: T } | { gagal: string } | null;

/** Ambil data dari API sekali (dan setiap muatUlang). */
function useAmbil<T>(path: string, schema: z.ZodType<T>, accessToken: string) {
  const [hasil, setHasil] = useState<Muat<T>>(null);
  const [ulangan, setUlangan] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    requestMeja(path, schema, { token: accessToken, signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setHasil({ data }); })
      .catch((e) => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagal(e) }); });
    return () => controller.abort();
  }, [path, schema, accessToken, ulangan]);
  return { hasil, muatUlang: () => setUlangan((n) => n + 1) };
}

// ---------- Editor Host ----------

export function EditorFlashcardQuizLive({ meja, segmen, accessToken, onBack, onSimpan }: PropsSegmen & { onSimpan: () => void }) {
  const waktu = useWaktuMeja();
  const path = `/api/segmen/${segmen.id}/konten`;
  const { hasil, muatUlang } = useAmbil(path, KontenSegmen, accessToken);
  const topik = segmen.topik ?? meja.topik;
  const judul = segmen.aktivitas === "quiz" ? "Siapkan Kuis" : "Sunting Flashcard";

  async function simpan(body: object) {
    try {
      await requestMeja(path, KontenSegmen, { token: accessToken, method: "PUT", body });
      onSimpan();
    } catch (e) {
      return pesanGagal(e);
    }
  }

  // Draf dari Gemini (POST /konten/generate). Tidak disimpan sampai Host menekan Simpan.
  async function mintaDraf(aktivitas: "flashcard" | "quiz", topik: string) {
    try {
      const { draf } = await requestMeja(`${path}/generate`, GenerateKontenRespons, { token: accessToken, method: "POST", body: { aktivitas, topik } });
      return draf;
    } catch (e) {
      throw new Error(pesanGagal(e));
    }
  }

  let isi: ReactNode = <p role="status">Memuat konten…</p>;
  if (hasil && "gagal" in hasil) {
    isi = <GagalKonten pesan={hasil.gagal} cobaLagi={muatUlang} />;
  } else if (hasil && (hasil.data.aktivitas === "flashcard" || hasil.data.aktivitas === "quiz")) {
    const data = hasil.data;
    // Jam HP bisa lebih dulu melewati jam mulai daripada server, jadi kunci dari keduanya digabung
    const terkunci = alasanKontenTerkunci(meja, segmen.status, waktu) ?? (data.terkunci ? "Konten sudah terkunci." : null);
    const sumberAwal = data.sumber ?? undefined;
    isi = data.aktivitas === "flashcard"
      ? <EditorKartu topik={topik} terkunci={terkunci} sumberAwal={sumberAwal} awal={data.kartu}
          saran={async t => { const draf = await mintaDraf("flashcard", t); return draf.aktivitas === "flashcard" ? draf.kartu : []; }}
          simpan={(kartu, sumber) => simpan(SimpanFlashcardBody.parse({ aktivitas: "flashcard", sumber, kartu }))} />
      : <EditorQuiz topik={topik} terkunci={terkunci} sumberAwal={sumberAwal}
          awal={data.soal.filter((s): s is Soal => "jawabanBenar" in s)}
          saran={async t => { const draf = await mintaDraf("quiz", t); return draf.aktivitas === "quiz" ? draf.soal : []; }}
          simpan={(soal, sumber) => simpan(SimpanQuizBody.parse({ aktivitas: "quiz", sumber, soal }))} />;
  } else if (hasil) {
    isi = <GagalKonten pesan="Jenis konten segmen ini sudah berubah. Muat ulang untuk melihat isinya." cobaLagi={muatUlang} />;
  }
  return <HalamanKonten judul={judul} topik={topik} onBack={onBack}>{isi}</HalamanKonten>;
}

// ---------- Flashcard (semua yang hadir) ----------

export function FlashcardLive({ meja, segmen, accessToken, onBack }: PropsSegmen) {
  const { hasil, muatUlang } = useAmbil(`/api/segmen/${segmen.id}/konten`, KontenSegmen, accessToken);
  const topik = segmen.topik ?? meja.topik;
  if (hasil && "data" in hasil && hasil.data.aktivitas === "flashcard" && hasil.data.kartu.length > 0) {
    return <FlashcardPreview daftar={hasil.data.kartu} topik={topik} onBack={onBack} />;
  }
  return (
    <HalamanKonten judul="Flashcard" topik={topik} onBack={onBack}>
      {!hasil ? <p role="status">Memuat kartu…</p>
        : "gagal" in hasil ? <GagalKonten pesan={hasil.gagal} cobaLagi={muatUlang} />
        : <p className="empty-panel">Belum ada kartu di segmen ini.</p>}
    </HalamanKonten>
  );
}

// ---------- Quiz ----------

/** Pengelola memantau progres dan dapat ikut menjawab jika hadir. */
export function QuizLive({ labelKembali, ...props }: PropsSegmen & { labelKembali?: string }) {
  const { meja, segmen, onBack } = props;
  const host = meja.saya.isHost || meja.saya.isCohost;
  const tertutup = segmen.status === "selesai" || segmen.status === "dilewati";
  const bisaMenjawab = Boolean(meja.saya.checkinAt && !meja.saya.pulangAt);
  const judul = tertutup ? "Hasil Kuis" : "Kuis Meja";
  return (
    <HalamanKonten judul={judul} topik={`${segmen.topik ?? meja.topik} · Segmen ${segmen.urutan}`} onBack={onBack} labelKembali={labelKembali}>
      {tertutup ? <HasilQuizLive {...props} /> : (
        <>
          {host && <ProgresQuizHost {...props} />}
          {bisaMenjawab ? <JawabQuizLive {...props} /> : (
            <p className="empty-panel">{meja.saya.pulangAt ? "Kehadiran Anda sudah berakhir." : "Konfirmasikan kehadiran di susunan kegiatan untuk ikut menjawab Kuis."}</p>
          )}
        </>
      )}
    </HalamanKonten>
  );
}

function JawabQuizLive({ segmen, accessToken }: PropsSegmen) {
  const { hasil, muatUlang } = useAmbil(`/api/segmen/${segmen.id}/konten?mode=peserta`, KontenSegmen, accessToken);
  const [pilihan, setPilihan] = useState<Record<string, number>>({});
  const [terkirim, setTerkirim] = useState<Record<string, number>>({});
  const [gagal, setGagal] = useState("");

  if (!hasil) return <p role="status">Memuat soal…</p>;
  if ("gagal" in hasil) return <GagalKonten pesan={hasil.gagal} cobaLagi={muatUlang} />;
  if (hasil.data.aktivitas !== "quiz" || hasil.data.soal.length === 0) return <p className="empty-panel">Belum ada soal Kuis pada segmen ini.</p>;

  const soal = hasil.data.soal as SoalPeserta[];
  const jawabanSaya = (s: SoalPeserta) => terkirim[s.id] ?? s.jawabanSaya;
  const terjawab = soal.filter((s) => jawabanSaya(s) !== null).length;

  async function jawab(event: FormEvent<HTMLFormElement>, soalId: string) {
    event.preventDefault();
    if (pilihan[soalId] === undefined) return;
    setGagal("");
    try {
      await requestMeja(`/api/segmen/${segmen.id}/quiz/jawab`, JawabRespons, {
        token: accessToken, method: "POST", body: { soalId, pilihan: pilihan[soalId] },
      });
      setTerkirim((current) => ({ ...current, [soalId]: pilihan[soalId] }));
    } catch (e) {
      setGagal(pesanGagal(e));
    }
  }

  return (
    <>
      <p className={styles.personal} role="status">{terjawab} dari {soal.length} soal dijawab</p>
      {gagal && <p role="alert" className={styles.error}>{gagal}</p>}
      {soal.map((item) => {
        const tersimpan = jawabanSaya(item);
        return (
          <section className="retro-panel" key={item.id}>
            <h2 className="panel-title">Soal {item.urutan}</h2>
            <form className={styles.body} onSubmit={(event) => void jawab(event, item.id)}>
              <fieldset className={styles.options} disabled={tersimpan !== null}>
                <legend>{item.pertanyaan}</legend>
                {item.pilihan.map((opsi, index) => (
                  <label key={index}>
                    <input type="radio" name={item.id} checked={(tersimpan ?? pilihan[item.id]) === index}
                      onChange={() => setPilihan({ ...pilihan, [item.id]: index })} />
                    {opsi}
                  </label>
                ))}
              </fieldset>
              {tersimpan !== null
                ? <p>Jawaban tersimpan. Hasil muncul setelah segmen ditutup.</p>
                : <button type="submit" className={styles.primary} disabled={pilihan[item.id] === undefined}>Kirim jawaban</button>}
            </form>
          </section>
        );
      })}
    </>
  );
}

function ProgresQuizHost({ meja, segmen }: PropsSegmen) {
  const [progres, setProgres] = useState<{ selesai: number; hadir: number } | null>(null);
  useEffect(() => dengarMeja(meja.id, {
    quiz_progres: (event) => { if (event.segmenId === segmen.id) setProgres({ selesai: event.selesaiMenjawab, hadir: event.jumlahHadir }); },
  }), [meja.id, segmen.id]);
  return (
    <section className="retro-panel" aria-labelledby="quiz-progress-title">
      <h2 className="panel-title" id="quiz-progress-title">Jawaban peserta</h2>
      <div className={styles.body}>
        <p role="status">{progres ? `${progres.selesai} dari ${progres.hadir} peserta selesai menjawab semua soal.` : "Menunggu peserta menjawab…"}</p>
        <p>Skor dan pembahasan tersedia saat segmen Kuis ditutup.</p>
      </div>
    </section>
  );
}

function HasilQuizLive({ meja, segmen, accessToken }: PropsSegmen) {
  const { hasil, muatUlang } = useAmbil(`/api/segmen/${segmen.id}/quiz/hasil`, HasilQuiz, accessToken);
  if (!hasil) return <p role="status">Memuat hasil…</p>;
  if ("gagal" in hasil) return <GagalKonten pesan={hasil.gagal} cobaLagi={muatUlang} />;
  const { skor, soal, totalSoal } = hasil.data;
  if (totalSoal === 0) return <p className="empty-panel">Belum ada soal Kuis pada segmen ini.</p>;
  return (
    <div className={styles.columns}>
      <section className="retro-panel" aria-labelledby="quiz-score-title">
        <h2 className="panel-title" id="quiz-score-title">Skor peserta</h2>
        <div className={styles.body}>
          {skor.length ? (
            <ol className={styles.quizList}>
              {skor.map((s) => (
                <li key={s.profil.id}><strong>{s.profil.nama}{s.isSaya ? " (Anda)" : ""}</strong> · {s.benar} / {totalSoal} benar</li>
              ))}
            </ol>
          ) : <p>Belum ada peserta yang telah mengonfirmasi kehadiran.</p>}
        </div>
      </section>
      <section className="retro-panel" aria-labelledby="quiz-explanations-title">
        <h2 className="panel-title" id="quiz-explanations-title">Pembahasan soal</h2>
        <ol className={`${styles.body} ${styles.quizList}`}>
          {soal.map((item) => (
            <li key={item.id}>
              <strong>{item.pertanyaan}</strong>
              {meja.saya.checkinAt && <p>Jawaban Anda · {item.jawabanSaya === null ? "Tidak dijawab" : item.pilihan[item.jawabanSaya]}</p>}
              <p>Jawaban benar · {item.pilihan[item.jawabanBenar]}</p>
              {item.pembahasan && <p>{item.pembahasan}</p>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

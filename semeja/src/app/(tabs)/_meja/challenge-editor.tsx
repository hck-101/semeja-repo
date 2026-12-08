"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { z } from "zod";
import { BATAS_SLIDE, KartuInput, SimpanPresentasiBody, SimpanQuizBody, type SlideInput, type SoalInput } from "@/contracts/challenge";
import {
  IsianBedahSoal, IsianPemantik, namaItemChallenge, simpanKontenChallenge,
  type AsalKonten, type SlideChallenge,
} from "./challenge-preview-data";
import { alasanKontenTerkunci, butuhTopikChallenge, labelAktivitas, type AktivitasChallenge } from "./jadwal-meja";
import { bisaKelolaMeja } from "./jalankan-meja";
import { useMejaPreview } from "./meja-preview-store";
import { drafQuizContoh } from "./quiz-meja-data";
import { useWaktuMeja } from "./use-waktu-meja";
import styles from "./challenge.module.css";
import review from "./review-meja.module.css";

const batasItem: Record<AktivitasChallenge, number> = {
  flashcard: 50, quiz: 30, presentasi: BATAS_SLIDE, bedah_soal: 30, diskusi: 30,
};

type DrafEditor<T> = { daftar: T[]; sumber: AsalKonten };

type EditorDaftarProps<T> = {
  aktivitas: AktivitasChallenge;
  awal?: T[];
  sumberAwal?: AsalKonten;
  kosong: T;
  isi: (item: T, ubah: (item: T) => void) => ReactNode;
  validasi: z.ZodType<T[]>;
  rapikan?: (item: T) => T;
  topik: string;
  terkunci: string | null;
  saran?: (topik: string) => T[] | Promise<T[]>; // bisa async: Meja asli memanggil AI lewat API
  isiJawaban?: (daftar: T[]) => T[] | null;
  simpan: (daftar: T[], sumber: AsalKonten) => string | undefined | Promise<string | undefined>;
};

function EditorDaftar<T>({
  aktivitas, awal, sumberAwal, kosong, isi, validasi, rapikan, topik, terkunci, saran, isiJawaban, simpan,
}: EditorDaftarProps<T>) {
  const [draf, setDraf] = useState<DrafEditor<T>>({ daftar: awal?.length ? awal : [kosong], sumber: sumberAwal ?? "manual" });
  const [sebelumAi, setSebelumAi] = useState<DrafEditor<T> | null>(null);
  const [indeks, setIndeks] = useState(0);
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  const [membuatDraf, setMembuatDraf] = useState(false);
  const daftar = terkunci ? awal ?? [] : draf.daftar;
  const aktif = Math.min(indeks, daftar.length - 1);
  const item = daftar[aktif];
  const nama = namaItemChallenge[aktivitas];
  const label = nama[0].toUpperCase() + nama.slice(1);

  function ubah(daftar: T[], indeksAktif = aktif) {
    setDraf({ ...draf, daftar });
    setIndeks(indeksAktif);
    setError("");
  }

  function buatDraf(daftar: T[] | null) {
    if (terkunci) return;
    if (!daftar) {
      setError("Isi soal yang ingin dijawab sebelum membuat draf jawaban.");
      return;
    }
    setSebelumAi(current => current ?? draf);
    setDraf({ daftar, sumber: "ai" });
    setIndeks(0);
    setError("");
  }

  async function mintaSaran(saran: (topik: string) => T[] | Promise<T[]>) {
    setMembuatDraf(true);
    setError("");
    try {
      buatDraf(await saran(topik));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Draf AI belum berhasil dibuat. Coba lagi.");
    } finally {
      setMembuatDraf(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (terkunci || menyimpan) return;
    const hasil = validasi.safeParse(rapikan ? draf.daftar.map(rapikan) : draf.daftar);
    if (!hasil.success) {
      const posisi = hasil.error.issues[0]?.path[0];
      if (typeof posisi === "number") setIndeks(posisi);
      setError(aktivitas === "quiz"
        ? "Isi pertanyaan, tulis 2–4 pilihan per soal, dan cek nomor jawaban benar."
        : `Lengkapi semua isian wajib pada ${nama}.`);
      return;
    }
    setMenyimpan(true);
    setError("");
    try {
      const galat = await simpan(hasil.data, draf.sumber);
      if (galat) setError(galat);
    } catch {
      setError("Konten belum bisa disimpan. Coba lagi.");
    } finally {
      setMenyimpan(false);
    }
  }

  return (
    <div className={styles.layout}>
      <section className="retro-panel" aria-labelledby="judul-isian-challenge">
        <h2 className="panel-title" id="judul-isian-challenge">{labelAktivitas[aktivitas]}</h2>
        <form className={review.body} onSubmit={submit}>
          {terkunci ? <p className={styles.notice} role="status">{terkunci}</p> : sebelumAi && (
            <p className={styles.notice} role="status"><strong>Draf AI · Belum disimpan</strong><br />Tinjau dan ubah draf sebelum menyimpan.</p>
          )}
          {item === undefined ? <p>Belum ada konten.</p> : (
            <>
              <div className={styles.itemNav} role="group" aria-label={`Pilih ${nama}`}>
                {daftar.map((_, i) => (
                  <button type="button" key={i} aria-pressed={i === aktif} onClick={() => setIndeks(i)}>{label} {i + 1}</button>
                ))}
              </div>
              <fieldset className={styles.isian} disabled={Boolean(terkunci) || menyimpan}>
                <legend>{label} {aktif + 1} dari {daftar.length}</legend>
                {isi(item, (nilai) => ubah(daftar.map((entry, i) => i === aktif ? nilai : entry)))}
              </fieldset>
            </>
          )}
          {error && !terkunci && <p className={review.error} role="alert">{error}</p>}
          {!terkunci && (
            <div className={review.actions}>
              <button type="submit" className={review.primary} disabled={menyimpan}>{menyimpan ? "Menyimpan…" : aktivitas === "quiz" ? "Simpan Quiz" : "Simpan konten"}</button>
              <button type="button" className={review.secondary} disabled={menyimpan || daftar.length >= batasItem[aktivitas]}
                onClick={() => ubah([...daftar, kosong], daftar.length)}>Tambah {nama}</button>
              {daftar.length > 1 && <button type="button" className={review.secondary} disabled={menyimpan}
                onClick={() => ubah(daftar.filter((_, i) => i !== aktif), Math.min(aktif, daftar.length - 2))}>Hapus {nama}</button>}
            </div>
          )}
        </form>
      </section>
      {!terkunci && (
        <aside className={styles.side} aria-label="Draf AI dan batas edit">
          {saran && <section className="retro-panel" aria-labelledby="judul-ai-challenge">
            <h2 className="panel-title" id="judul-ai-challenge">Draf dengan AI · P1</h2>
            <div className={`${review.body} ${styles.ai}`}>
              <p>Topik segmen <strong>{topik}</strong></p>
              {isiJawaban && <button type="button" className={review.secondary}
                onClick={() => buatDraf(isiJawaban(draf.daftar))}>Buat jawaban dari soal</button>}
              <button type="button" className={review.primary} disabled={membuatDraf} onClick={() => void mintaSaran(saran)}>
                {membuatDraf ? "Membuat draf…" : isiJawaban ? "Buat soal dan jawaban dari topik" : "Buat draf dengan AI"}
              </button>
              {sebelumAi && <button type="button" className={review.secondary} onClick={() => {
                setDraf(sebelumAi);
                setSebelumAi(null);
                setIndeks(0);
                setError("");
              }}>Buang draf AI</button>}
              <small>Periksa dan edit draf AI sebelum disimpan.</small>
            </div>
          </section>}
          <p className={styles.batas}>Konten terkunci saat Meja dimulai atau jadwal mulai tiba, mana yang lebih dulu.</p>
        </aside>
      )}
    </div>
  );
}

function Teks({ label, value, ubah, batas, opsional = false, baris = 2 }: {
  label: string; value: string; ubah: (value: string) => void;
  batas: number; opsional?: boolean; baris?: number;
}) {
  const id = useId();
  return (
    <div className={review.field}>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={baris} required={!opsional} maxLength={batas} value={value} onChange={event => ubah(event.target.value)} />
    </div>
  );
}

function IsianPresentasi({ item, ubah }: { item: SlideChallenge; ubah: (item: SlideChallenge) => void }) {
  return (
    <>
      <label className={review.field}>Judul slide
        <input required maxLength={200} value={item.judul} onChange={event => ubah({ ...item, judul: event.target.value })} />
      </label>
      <div className={styles.isian}>
        <p>Poin slide ({item.poin.length}/6)</p>
        {item.poin.map((poin, index) => (
          <label key={index} className={review.field}>Poin {index + 1}
            <input required maxLength={300} value={poin} onChange={event => {
              const nilai = event.target.value;
              ubah({ ...item, poin: item.poin.map((entry, i) => i === index ? nilai : entry) });
            }} />
          </label>
        ))}
        <div className={review.actions}>
          <button type="button" className={review.secondary} disabled={item.poin.length >= 6}
            onClick={() => ubah({ ...item, poin: [...item.poin, ""] })}>Tambah poin</button>
          <button type="button" className={review.secondary} disabled={item.poin.length <= 1}
            onClick={() => ubah({ ...item, poin: item.poin.slice(0, -1) })}>Hapus poin terakhir</button>
        </div>
      </div>
      <Teks label="Catatan pembicara (opsional)" value={item.catatanPembicara ?? ""} opsional batas={1000}
        ubah={catatanPembicara => ubah({ ...item, catatanPembicara })} />
    </>
  );
}

export function EditorSlide(props: Pick<EditorDaftarProps<SlideInput>, "awal" | "sumberAwal" | "topik" | "terkunci" | "saran" | "simpan">) {
  return <EditorDaftar<SlideInput> {...props} aktivitas="presentasi"
    kosong={{ judul: "", poin: [""], catatanPembicara: null }} validasi={SimpanPresentasiBody.shape.slide}
    isi={(item, ubah) => <IsianPresentasi item={item} ubah={ubah} />} />;
}

type KartuChallengeInput = z.infer<typeof KartuInput>;
type PropsEditor<T> = Pick<EditorDaftarProps<T>, "awal" | "sumberAwal" | "topik" | "terkunci" | "saran" | "simpan">;

/** Editor kartu Flashcard; dipakai versi contoh dan Meja asli (flashcard-quiz-live.tsx). */
export function EditorKartu(props: PropsEditor<KartuChallengeInput>) {
  return (
    <EditorDaftar<KartuChallengeInput> {...props} aktivitas="flashcard"
      kosong={{ depan: "", belakang: "" }} validasi={z.array(KartuInput).min(1).max(batasItem.flashcard)}
      rapikan={item => ({ depan: item.depan.trim(), belakang: item.belakang.trim() })}
      saran={props.saran ?? (topik => [
        { depan: topik, belakang: "Jelaskan pengertian topik ini dengan kata-katamu sendiri." },
        { depan: "Contoh penerapan", belakang: `Sebutkan satu contoh penerapan dari ${topik}.` },
      ])}
      isi={(item, ubah) => (
        <div className={styles.duaKolom}>
          <Teks label="Sisi depan" value={item.depan} batas={300} ubah={depan => ubah({ ...item, depan })} />
          <Teks label="Sisi belakang" value={item.belakang} batas={500} ubah={belakang => ubah({ ...item, belakang })} />
        </div>
      )} />
  );
}

/** Editor soal Quiz pilihan ganda; dipakai versi contoh dan Meja asli (flashcard-quiz-live.tsx). */
export function EditorQuiz(props: PropsEditor<SoalInput>) {
  const jawabanBenarId = useId();
  return (
    <EditorDaftar<SoalInput> {...props} aktivitas="quiz"
      kosong={{ pertanyaan: "", pilihan: [], jawabanBenar: 0, pembahasan: null }} validasi={SimpanQuizBody.shape.soal}
      rapikan={item => ({
        pertanyaan: item.pertanyaan.trim(), pilihan: item.pilihan.map(opsi => opsi.trim()).filter(Boolean),
        jawabanBenar: item.jawabanBenar, pembahasan: item.pembahasan?.trim() || null,
      })}
      saran={props.saran ?? (topik => drafQuizContoh.map((item, index) => index === 0
        ? { ...item, pertanyaan: `Saat membahas ${topik}, apa tujuan pertanyaan lanjutan?` } : item))}
      isi={(item, ubah) => (
        <>
          <Teks label="Pertanyaan" value={item.pertanyaan} batas={500} ubah={pertanyaan => ubah({ ...item, pertanyaan })} />
          <Teks label="Pilihan, satu per baris" value={item.pilihan.join("\n")} batas={803} baris={4}
            ubah={pilihan => ubah({ ...item, pilihan: pilihan.split("\n") })} />
          <div className={review.field}>
            <label htmlFor={jawabanBenarId}>Nomor jawaban benar</label>
            <select id={jawabanBenarId} value={item.jawabanBenar} onChange={event => ubah({ ...item, jawabanBenar: Number(event.target.value) })}>
              {[1, 2, 3, 4].map(nomor => <option key={nomor} value={nomor - 1}>{nomor}</option>)}
            </select>
          </div>
          <Teks label="Pembahasan (opsional)" value={item.pembahasan ?? ""} batas={1000} opsional
            ubah={pembahasan => ubah({ ...item, pembahasan })} />
        </>
      )} />
  );
}

const kalimatJawabanContoh = "Jelaskan gagasan utama, dukung dengan satu contoh, lalu simpulkan.";

export function ChallengeEditor({ mejaId, segmenId, onBack }: { mejaId: string; segmenId: string; onBack: () => void }) {
  const { semuaMeja, ubahMeja } = useMejaPreview();
  const waktu = useWaktuMeja();
  const judul = useRef<HTMLHeadingElement>(null);
  const meja = semuaMeja.find(item => item.detail.id === mejaId);
  const segmen = meja?.detail.segmen.find(item => item.id === segmenId);

  useEffect(() => { judul.current?.focus(); }, [segmenId]);

  if (!meja || !segmen || !bisaKelolaMeja(meja.detail) || !butuhTopikChallenge(segmen.aktivitas)) {
    return <div className={review.page}><button type="button" className={review.back} onClick={onBack}>← Kembali</button><p className="empty-panel">Editor konten tidak tersedia.</p></div>;
  }

  const { aktivitas } = segmen;
  const konten = meja.konten?.[segmenId];
  const quiz = meja.quiz?.[segmenId];
  const topik = segmen.topik?.trim() || meja.detail.topik;
  const terkunci = alasanKontenTerkunci(meja.detail, segmen.status, waktu);

  function simpan(data: Parameters<typeof simpanKontenChallenge>[2]) {
    if (!meja || !segmen) return "Konten tidak tersedia.";
    const alasan = alasanKontenTerkunci(meja.detail, segmen.status, Date.now());
    if (alasan) return alasan;
    ubahMeja(mejaId, current => simpanKontenChallenge(current, segmenId, data));
    onBack();
  }

  return (
    <div className={review.page}>
      <button type="button" className={review.back} onClick={onBack}>← Kembali</button>
      <header className={review.heading}>
        <h1 className="page-title" ref={judul} tabIndex={-1}>{terkunci ? "Konten terkunci" : aktivitas === "quiz" ? "Siapkan Quiz" : `Editor ${labelAktivitas[aktivitas]}`}</h1>
        <p>{topik} · Segmen {segmen.urutan}</p>
      </header>
      {aktivitas === "flashcard" && (
        <EditorKartu topik={topik} terkunci={terkunci}
          awal={konten?.aktivitas === "flashcard" ? konten.kartu : undefined} sumberAwal={konten?.sumber}
          simpan={(kartu, sumber) => simpan({ aktivitas, kartu, sumber })} />
      )}
      {aktivitas === "quiz" && (
        <EditorQuiz topik={topik} terkunci={terkunci} awal={quiz?.soal} sumberAwal={quiz?.sumber}
          simpan={(soal, sumber) => simpan({ aktivitas, soal, sumber })} />
      )}
      {aktivitas === "presentasi" && (
        <EditorSlide topik={topik} terkunci={terkunci}
          awal={konten?.aktivitas === "presentasi" ? konten.slide : undefined} sumberAwal={konten?.sumber}
          saran={topik => [
            { judul: topik, poin: ["Perkenalkan konsep utama.", "Hubungkan konsep dengan satu contoh."], catatanPembicara: "Ajak peserta memberi contoh." },
            { judul: "Ringkasan", poin: ["Sebutkan poin yang perlu diingat."], catatanPembicara: null },
          ]}
          simpan={(slide, sumber) => simpan({ aktivitas, slide, sumber })} />
      )}
      {aktivitas === "bedah_soal" && (
        <EditorDaftar aktivitas={aktivitas} topik={topik} terkunci={terkunci}
          awal={konten?.aktivitas === "bedah_soal" ? konten.item : undefined} sumberAwal={konten?.sumber}
          kosong={{ soal: "", jawaban: "" }} validasi={z.array(IsianBedahSoal).min(1).max(batasItem.bedah_soal)}
          saran={topik => [{ soal: `Bagaimana kamu menjelaskan ${topik} dengan satu contoh?`, jawaban: kalimatJawabanContoh }]}
          isiJawaban={daftar => daftar.every(item => item.soal.trim())
            ? daftar.map(item => ({ ...item, jawaban: kalimatJawabanContoh })) : null}
          isi={(item, ubah) => (
            <>
              <Teks label="Soal" value={item.soal} batas={500} ubah={soal => ubah({ ...item, soal })} />
              <Teks label="Jawaban" value={item.jawaban} batas={1000} ubah={jawaban => ubah({ ...item, jawaban })} />
            </>
          )}
          simpan={(item, sumber) => simpan({ aktivitas, item, sumber })} />
      )}
      {aktivitas === "diskusi" && (
        <EditorDaftar aktivitas={aktivitas} topik={topik} terkunci={terkunci}
          awal={konten?.aktivitas === "diskusi" ? konten.pemantik : undefined} sumberAwal={konten?.sumber}
          kosong={{ teks: "" }} validasi={z.array(IsianPemantik).min(1).max(batasItem.diskusi)}
          saran={topik => [{ teks: `Apa pengalamanmu yang paling relevan dengan ${topik}?` }, { teks: "Apa satu hal yang ingin kamu diskusikan lebih jauh?" }]}
          isi={(item, ubah) => <Teks label="Teks pemantik" value={item.teks} batas={500} ubah={teks => ubah({ teks })} />}
          simpan={(pemantik, sumber) => simpan({ aktivitas, pemantik, sumber })} />
      )}
    </div>
  );
}

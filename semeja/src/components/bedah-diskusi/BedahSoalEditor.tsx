"use client";

import type { FormEvent } from "react";
import type { z } from "zod";
import {
  BATAS_BEDAH_DISKUSI,
  SimpanBedahSoalBody,
  type BedahSoalItem,
  type BedahSoalItemInput,
} from "@/contracts/bedah-diskusi";
import type { SumberKonten } from "@/contracts/enums";
import { mintaDrafBedahSoal, simpanKonten } from "./bedah-diskusi-api";
import { jawabSoalKosong } from "./bedah-soal-ai";
import { EditorAksi, TextareaBerhitung } from "./EditorBagian";
import { PanelDrafAi } from "./PanelDrafAi";
import { useDrafAi } from "./useDrafAi";
import { useEditorKonten } from "./useEditorKonten";
import styles from "./bedah-diskusi.module.css";

type Props = {
  segmenId: string;
  accessToken: string;
  /** Topik segmen (atau topik Meja), dipakai AI untuk membuat soal. */
  topik: string;
  /** Isi lengkap versi Host (jawaban selalu terisi). */
  awal: BedahSoalItem[];
  /** "ai" jika isi awal berasal dari draf generate; tetap "ai" walau sudah diedit. */
  sumber: z.infer<typeof SumberKonten> | null;
  /** Hasil kontenTerkunci(): Meja sudah dimulai atau jam mulai rencana lewat. */
  terkunci: boolean;
  onTersimpan?: (item: BedahSoalItemInput[]) => void;
};

const SOAL_KOSONG: BedahSoalItemInput = { soal: "", jawaban: "" };

export function BedahSoalEditor({ segmenId, accessToken, topik, awal, sumber, terkunci, onTersimpan }: Props) {
  const editor = useEditorKonten<BedahSoalItemInput>({
    awal: awal.map(({ soal, jawaban }) => ({ soal, jawaban: jawaban ?? "" })),
    kosong: SOAL_KOSONG,
    batas: BATAS_BEDAH_DISKUSI.jumlahSoal,
  });
  const ai = useDrafAi(editor, sumber);

  if (terkunci) return <BedahSoalTerkunci item={awal} />;

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ai.sibuk) return;
    const body = SimpanBedahSoalBody.safeParse({
      aktivitas: "bedah_soal",
      sumber: ai.sumber,
      item: editor.isian.map(({ soal, jawaban }) => ({ soal, jawaban })),
    });
    if (!body.success) {
      editor.gagal("Setiap soal perlu teks soal dan jawabannya. Lengkapi atau hapus soal yang masih kosong.");
      return;
    }
    await editor.simpan(async () => {
      await simpanKonten(segmenId, body.data, accessToken);
      ai.tersimpan();
      onTersimpan?.(body.data.item);
    });
  }

  const aksiAi = [
    { label: "Isi jawaban yang kosong", jalankan: () => void ai.minta(() => jawabSoalKosong(editor.isian, segmenId, accessToken)) },
    { label: "Buat soal dari topik", jalankan: () => void ai.minta(() => mintaDrafBedahSoal(segmenId, { mode: "topik", topik }, accessToken)) },
  ];

  return (
    <form className={styles.form} onSubmit={kirim} noValidate>
      <PanelDrafAi topik={topik} aksi={aksiAi} ai={ai} />
      <fieldset className={styles.daftar} disabled={editor.status.tahap === "menyimpan" || ai.sibuk}>
        {editor.isian.map((baris, index) => (
          <fieldset key={baris.kunci} className={`retro-panel ${styles.isian}`}>
            <legend className="panel-title">Soal {index + 1}</legend>
            <div className={styles.body}>
              <TextareaBerhitung
                label="Soal"
                rows={3}
                maks={BATAS_BEDAH_DISKUSI.panjangSoal}
                value={baris.soal}
                onChange={(soal) => editor.ubah(baris.kunci, { soal })}
              />
              <TextareaBerhitung
                label="Jawaban atau pembahasan"
                rows={4}
                maks={BATAS_BEDAH_DISKUSI.panjangJawaban}
                value={baris.jawaban}
                onChange={(jawaban) => editor.ubah(baris.kunci, { jawaban })}
              />
              {editor.bisaHapus && (
                <button type="button" className={styles.secondary} onClick={() => editor.hapus(baris.kunci)}>
                  Hapus soal {index + 1}
                </button>
              )}
            </div>
          </fieldset>
        ))}
      </fieldset>

      <EditorAksi
        status={editor.status}
        jumlah={`${editor.isian.length} / ${BATAS_BEDAH_DISKUSI.jumlahSoal} soal`}
        labelTambah="Tambah soal"
        labelSimpan="Simpan soal"
        pesanTersimpan="Soal tersimpan. Masih bisa diubah sampai Meja dimulai."
        bisaTambah={editor.bisaTambah}
        nonaktif={ai.sibuk}
        onTambah={editor.tambah}
      />
    </form>
  );
}

function BedahSoalTerkunci({ item }: { item: BedahSoalItem[] }) {
  return (
    <section className="retro-panel" aria-labelledby="bedah-soal-terkunci">
      <h2 className="panel-title" id="bedah-soal-terkunci">Soal Bedah soal</h2>
      <div className={styles.body}>
        <p>Soal terkunci karena Meja sudah dimulai atau jam mulainya lewat.</p>
        {item.length === 0 ? (
          <p>Segmen ini tidak memiliki soal.</p>
        ) : (
          <ol className={styles.bacaSaja}>
            {item.map((soal) => (
              <li key={soal.id}>
                <strong>{soal.soal}</strong>
                {soal.jawaban && <p>{soal.jawaban}</p>}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

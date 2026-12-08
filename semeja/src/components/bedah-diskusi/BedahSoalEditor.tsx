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
import { simpanKonten } from "./bedah-diskusi-api";
import { EditorAksi, TextareaBerhitung } from "./EditorBagian";
import { useEditorKonten } from "./useEditorKonten";
import styles from "./bedah-diskusi.module.css";

type Props = {
  segmenId: string;
  accessToken: string;
  /** Isi lengkap versi Host (jawaban selalu terisi). */
  awal: BedahSoalItem[];
  /** "ai" jika isi awal berasal dari draf generate; tetap "ai" walau sudah diedit. */
  sumber: z.infer<typeof SumberKonten> | null;
  /** Hasil kontenTerkunci(): Meja sudah dimulai atau jam mulai rencana lewat. */
  terkunci: boolean;
  onTersimpan?: (item: BedahSoalItemInput[]) => void;
};

const SOAL_KOSONG: BedahSoalItemInput = { soal: "", jawaban: "" };

export function BedahSoalEditor({ segmenId, accessToken, awal, sumber, terkunci, onTersimpan }: Props) {
  const editor = useEditorKonten<BedahSoalItemInput>({
    awal: awal.map(({ soal, jawaban }) => ({ soal, jawaban: jawaban ?? "" })),
    kosong: SOAL_KOSONG,
    batas: BATAS_BEDAH_DISKUSI.jumlahSoal,
  });

  if (terkunci) return <BedahSoalTerkunci item={awal} />;

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = SimpanBedahSoalBody.safeParse({
      aktivitas: "bedah_soal",
      sumber: sumber ?? "manual",
      item: editor.isian.map(({ soal, jawaban }) => ({ soal, jawaban })),
    });
    if (!body.success) {
      editor.gagal("Setiap soal perlu teks soal dan jawabannya. Lengkapi atau hapus soal yang masih kosong.");
      return;
    }
    await editor.simpan(async () => {
      await simpanKonten(segmenId, body.data, accessToken);
      onTersimpan?.(body.data.item);
    });
  }

  return (
    <form className={styles.form} onSubmit={kirim} noValidate>
      <fieldset className={styles.daftar} disabled={editor.status.tahap === "menyimpan"}>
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
          <p>Segmen ini tidak punya soal.</p>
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

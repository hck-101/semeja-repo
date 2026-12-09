"use client";

import type { FormEvent } from "react";
import type { z } from "zod";
import { BATAS_BEDAH_DISKUSI, SimpanDiskusiBody, type Pemantik, type PemantikInput } from "@/contracts/bedah-diskusi";
import type { SumberKonten } from "@/contracts/enums";
import { mintaDrafDiskusi, simpanKonten } from "./bedah-diskusi-api";
import { EditorAksi, TextareaBerhitung } from "./EditorBagian";
import { PanelDrafAi } from "./PanelDrafAi";
import { useDrafAi } from "./useDrafAi";
import { useEditorKonten } from "./useEditorKonten";
import styles from "./bedah-diskusi.module.css";

type Props = {
  segmenId: string;
  accessToken: string;
  /** Topik segmen (atau topik Meja), dipakai AI untuk membuat pemantik. */
  topik: string;
  awal: Pemantik[];
  /** "ai" jika isi awal berasal dari draf generate; tetap "ai" walau sudah diedit. */
  sumber: z.infer<typeof SumberKonten> | null;
  /** Hasil kontenTerkunci(): Meja sudah dimulai atau jam mulai rencana lewat. */
  terkunci: boolean;
  onTersimpan?: (pemantik: PemantikInput[]) => void;
};

const PEMANTIK_KOSONG: PemantikInput = { teks: "" };

export function DiskusiEditor({ segmenId, accessToken, topik, awal, sumber, terkunci, onTersimpan }: Props) {
  const editor = useEditorKonten<PemantikInput>({
    awal: awal.map(({ teks }) => ({ teks })),
    kosong: PEMANTIK_KOSONG,
    batas: BATAS_BEDAH_DISKUSI.jumlahPemantik,
  });
  const ai = useDrafAi(editor, sumber);

  if (terkunci) return <DiskusiTerkunci pemantik={awal} />;

  async function kirim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ai.sibuk) return;
    const body = SimpanDiskusiBody.safeParse({
      aktivitas: "diskusi",
      sumber: ai.sumber,
      pemantik: editor.isian.map(({ teks }) => ({ teks })),
    });
    if (!body.success) {
      editor.gagal("Setiap pemantik perlu teks. Lengkapi atau hapus pemantik yang masih kosong.");
      return;
    }
    await editor.simpan(async () => {
      await simpanKonten(segmenId, body.data, accessToken);
      ai.tersimpan();
      onTersimpan?.(body.data.pemantik);
    });
  }

  const aksiAi = [
    { label: "Buat pemantik dari topik", jalankan: () => void ai.minta(() => mintaDrafDiskusi(segmenId, topik, accessToken)) },
  ];

  return (
    <form className={styles.form} onSubmit={kirim} noValidate>
      <PanelDrafAi topik={topik} aksi={aksiAi} ai={ai} />
      <fieldset className={styles.daftar} disabled={editor.status.tahap === "menyimpan" || ai.sibuk}>
        {editor.isian.map((baris, index) => (
          <fieldset key={baris.kunci} className={`retro-panel ${styles.isian}`}>
            <legend className="panel-title">Pemantik {index + 1}</legend>
            <div className={styles.body}>
              <TextareaBerhitung
                label="Pertanyaan atau pernyataan pemantik"
                rows={3}
                maks={BATAS_BEDAH_DISKUSI.panjangPemantik}
                value={baris.teks}
                onChange={(teks) => editor.ubah(baris.kunci, { teks })}
              />
              {editor.bisaHapus && (
                <button type="button" className={styles.secondary} onClick={() => editor.hapus(baris.kunci)}>
                  Hapus pemantik {index + 1}
                </button>
              )}
            </div>
          </fieldset>
        ))}
      </fieldset>

      <EditorAksi
        status={editor.status}
        jumlah={`${editor.isian.length} / ${BATAS_BEDAH_DISKUSI.jumlahPemantik} pemantik`}
        labelTambah="Tambah pemantik"
        labelSimpan="Simpan pemantik"
        pesanTersimpan="Pemantik tersimpan. Masih bisa diubah sampai Meja dimulai."
        bisaTambah={editor.bisaTambah}
        nonaktif={ai.sibuk}
        onTambah={editor.tambah}
      />
    </form>
  );
}

function DiskusiTerkunci({ pemantik }: { pemantik: Pemantik[] }) {
  return (
    <section className="retro-panel" aria-labelledby="diskusi-terkunci">
      <h2 className="panel-title" id="diskusi-terkunci">Pemantik Diskusi</h2>
      <div className={styles.body}>
        <p>Pemantik terkunci karena Meja sudah dimulai atau jam mulainya lewat.</p>
        {pemantik.length === 0 ? (
          <p>Segmen ini tidak memiliki pemantik.</p>
        ) : (
          <ol className={styles.bacaSaja}>
            {pemantik.map((item) => <li key={item.id}>{item.teks}</li>)}
          </ol>
        )}
      </div>
    </section>
  );
}

"use client";
// Sub-layar "Atur rundown": tambah/ubah satu segmen (aktivitas, durasi, topik Challenge, catatan, urutan)
import { useState } from "react";
import { Article } from "pixelarticons/react/Article.js";
import { Clock } from "pixelarticons/react/Clock.js";
import { AKTIVITAS_CHALLENGE, AktivitasRundown } from "@/contracts";
import { Input, Kartu, Layar, Panel, Pilihan, Tombol, type Remah } from "@/components/ui";
import { formatJam, formatMenit, LABEL_AKTIVITAS, PILIHAN_DURASI, tambahMenit } from "@/lib/meja/tampilan";

export type SegmenForm = {
  kunci: string;
  aktivitas: AktivitasRundown;
  durasiRencanaMenit: number;
  catatan: string;
  topik: string;
};

type Props = {
  awal: SegmenForm | null;
  indeks: number | null;
  jumlah: number;
  menitLain: number;
  mulaiIso: string | null;
  remah: Remah[];
  onKembali: () => void;
  onSimpan: (segmen: SegmenForm, urutan: number) => void;
  onHapus?: () => void;
};

const MAKS_TOTAL_MENIT = 12 * 60;

export function AturSegmen({ awal, indeks, jumlah, menitLain, mulaiIso, remah, onKembali, onSimpan, onHapus }: Props) {
  const [s, setS] = useState<SegmenForm>(() => awal ?? { kunci: "", aktivitas: "diskusi", durasiRencanaMenit: 30, catatan: "", topik: "" });
  const [urutan, setUrutan] = useState(indeks === null ? jumlah + 1 : indeks + 1);

  const baru = indeks === null;
  const banyakPosisi = baru ? jumlah + 1 : jumlah;
  const total = menitLain + s.durasiRencanaMenit;
  const kelebihan = total > MAKS_TOTAL_MENIT;
  const challenge = (AKTIVITAS_CHALLENGE as readonly string[]).includes(s.aktivitas);
  const ubah = (p: Partial<SegmenForm>) => setS((x) => ({ ...x, ...p }));

  // Topik hanya untuk Challenge; segmen baru diberi kunci unik untuk key daftar
  const simpan = () => onSimpan({ ...s, topik: challenge ? s.topik : "", kunci: s.kunci || crypto.randomUUID() }, urutan);

  return (
    <Layar
      menu="grup"
      judulHeader="Buka Meja"
      kembali={onKembali}
      remah={remah}
      judul="Atur rundown"
      sub="Tentukan aktivitas, durasi, dan urutan segmen."
      aksi={
        <>
          <Tombol disabled={kelebihan} onClick={simpan}>
            {baru ? "Tambah segmen" : "Simpan segmen"}
          </Tombol>
          {onHapus && (
            <Tombol varian="bahaya" onClick={onHapus}>
              Hapus segmen
            </Tombol>
          )}
          <Tombol varian="teks" className="hidden lg:block lg:self-start" onClick={onKembali}>
            Kembali ke form
          </Tombol>
        </>
      }
    >
      <Panel judul="Segmen" isi="form" judulDiMobile={false}>
        <Pilihan label="Jenis segmen" value={s.aktivitas} ikon={<Article className="size-5" />} onChange={(e) => ubah({ aktivitas: e.target.value as AktivitasRundown })}>
          {AktivitasRundown.options.map((a) => (
            <option key={a} value={a}>
              {LABEL_AKTIVITAS[a]}
            </option>
          ))}
        </Pilihan>
        <Pilihan label="Durasi" value={s.durasiRencanaMenit} ikon={<Clock className="size-5" />} onChange={(e) => ubah({ durasiRencanaMenit: Number(e.target.value) })}>
          {PILIHAN_DURASI.map((m) => (
            <option key={m} value={m}>
              {m} menit
            </option>
          ))}
        </Pilihan>
        {challenge && (
          <Input
            label="Topik Challenge"
            value={s.topik}
            maxLength={120}
            placeholder="Misal: Vocabulary for describing places"
            onChange={(e) => ubah({ topik: e.target.value })}
          />
        )}
        <Input label="Catatan (opsional)" value={s.catatan} maxLength={200} placeholder="Misal: Latihan percakapan" onChange={(e) => ubah({ catatan: e.target.value })} />
        {banyakPosisi > 1 && (
          <Pilihan label="Urutan" value={urutan} onChange={(e) => setUrutan(Number(e.target.value))}>
            {Array.from({ length: banyakPosisi }, (_, k) => (
              <option key={k} value={k + 1}>
                Segmen ke-{k + 1}
              </option>
            ))}
          </Pilihan>
        )}
      </Panel>

      <Kartu warna="gelap" className="px-4 py-4">
        <p className="font-bold text-teal">Total rencana {formatMenit(total)}</p>
        <p className={`mt-1 text-sm ${kelebihan ? "font-bold text-peach" : ""}`}>
          {kelebihan
            ? "Total rundown maksimal 12 jam. Kurangi durasi segmen."
            : mulaiIso
              ? `Perkiraan selesai pukul ${formatJam(tambahMenit(mulaiIso, total))} WIB.`
              : "Isi tanggal dan jam mulai untuk melihat perkiraan selesai."}
        </p>
      </Kartu>
    </Layar>
  );
}

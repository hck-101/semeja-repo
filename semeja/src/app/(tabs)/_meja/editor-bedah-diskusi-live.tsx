"use client";

import type { ReactNode } from "react";
import { BedahSoalEditor } from "@/components/bedah-diskusi/BedahSoalEditor";
import { DiskusiEditor } from "@/components/bedah-diskusi/DiskusiEditor";
import { GagalKonten, HalamanKonten, useKontenSegmen, type PropsSegmen } from "./challenge-live";
import { alasanKontenTerkunci } from "./jadwal-meja";
import { useWaktuMeja } from "./use-waktu-meja";

const judulEditor = { bedah_soal: "Sunting bedah soal", diskusi: "Sunting diskusi" } as const;

// Editor Bedah soal & Diskusi dengan data sungguhan: GET konten di sini, simpan (PUT) di dalam komponen editornya
export function EditorBedahDiskusiLive({ meja, segmen, accessToken, onBack, onSimpan }: PropsSegmen & {
  segmen: PropsSegmen["segmen"] & { aktivitas: "bedah_soal" | "diskusi" };
  onSimpan: () => void;
}) {
  const waktu = useWaktuMeja();
  const { hasil, muatUlang } = useKontenSegmen(segmen.id, accessToken);
  const topik = segmen.topik ?? meja.topik;
  // Jam HP bisa lebih dulu melewati jam mulai daripada server, jadi kunci dari keduanya digabung
  const terkunci = Boolean(alasanKontenTerkunci(meja, segmen.status, waktu)) || Boolean(hasil && "data" in hasil && hasil.data.terkunci);

  let isi: ReactNode = <p role="status">Memuat konten…</p>;
  if (hasil && "gagal" in hasil) {
    isi = <GagalKonten pesan={hasil.gagal} cobaLagi={() => muatUlang(n => n + 1)} />;
  } else if (hasil?.data.aktivitas === "bedah_soal") {
    isi = <BedahSoalEditor key={segmen.id} segmenId={segmen.id} accessToken={accessToken} topik={topik}
      awal={hasil.data.item} sumber={hasil.data.sumber} terkunci={terkunci} onTersimpan={onSimpan} />;
  } else if (hasil?.data.aktivitas === "diskusi") {
    isi = <DiskusiEditor key={segmen.id} segmenId={segmen.id} accessToken={accessToken} topik={topik}
      awal={hasil.data.pemantik} sumber={hasil.data.sumber} terkunci={terkunci} onTersimpan={onSimpan} />;
  } else if (hasil) {
    isi = <GagalKonten pesan="Jenis konten segmen ini sudah berubah. Muat ulang untuk melihat isinya." cobaLagi={() => muatUlang(n => n + 1)} />;
  }

  return <HalamanKonten judul={judulEditor[segmen.aktivitas]} topik={topik} onBack={onBack}>{isi}</HalamanKonten>;
}

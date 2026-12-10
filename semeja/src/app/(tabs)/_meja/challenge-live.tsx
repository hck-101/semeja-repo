"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useEffect, useState, type ReactNode } from "react";
import { GenerateKontenRespons, KontenSegmen, SimpanPresentasiBody, TampilanRespons } from "@/contracts/challenge";
import { BukaJawabanRespons } from "@/contracts/bedah-diskusi";
import type { MejaDetail } from "@/contracts/meja";
import { dengarMeja, pesanGagal, requestMeja } from "@/lib/meja-client";
import { EditorSlide } from "./challenge-editor";
import { jumlahItemPenampil, type KontenPenampil, type TampilanChallenge } from "./challenge-preview-data";
import { alasanKontenTerkunci, labelAktivitas } from "./jadwal-meja";
import { PenampilChallenge } from "./penampil-challenge";
import { useWaktuMeja } from "./use-waktu-meja";
import styles from "./review-meja.module.css";

export type PropsSegmen = {
  meja: MejaDetail;
  segmen: MejaDetail["segmen"][number];
  accessToken: string;
  onBack: () => void;
};

type KontenPenampilSegmen = Extract<KontenSegmen, { aktivitas: "presentasi" | "bedah_soal" | "diskusi" }>;

export function useKontenSegmen(segmenId: string, accessToken: string) {
  const [hasil, setHasil] = useState<{ data: KontenPenampilSegmen } | { gagal: string } | null>(null);
  const [ulangan, muatUlang] = useState(0);
  const path = `/api/segmen/${segmenId}/konten`;
  useEffect(() => {
    const controller = new AbortController();
    requestMeja(path, KontenSegmen, { token: accessToken, signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.aktivitas === "presentasi" || data.aktivitas === "bedah_soal" || data.aktivitas === "diskusi") setHasil({ data });
        else setHasil({ gagal: "Segmen ini tidak memakai penampil tersinkron." });
      })
      .catch((e) => { if (!controller.signal.aborted) setHasil({ gagal: pesanGagal(e) }); });
    return () => controller.abort();
  }, [path, accessToken, ulangan]);
  return { hasil, path, muatUlang };
}

export function HalamanKonten({ judul, topik, onBack, labelKembali = "Kembali ke susunan kegiatan", children }: {
  judul: string; topik: string; onBack: () => void; labelKembali?: string; children: ReactNode;
}) {
  return (
    <div className={styles.page} data-aksen="challenge">
      <TombolNavigasi onClick={onBack}>{labelKembali}</TombolNavigasi>
      <header className={styles.heading}>
        <h1 className="page-title">{judul}</h1>
        <p>{topik}</p>
      </header>
      {children}
    </div>
  );
}

export function GagalKonten({ pesan, cobaLagi }: { pesan: string; cobaLagi: () => void }) {
  return (
    <div className={styles.actions}>
      <p role="alert" className={styles.error}>{pesan}</p>
      <button type="button" className={styles.secondary} onClick={cobaLagi}>Coba lagi</button>
    </div>
  );
}

export function EditorPresentasiLive({ meja, segmen, accessToken, onBack, onSimpan }: PropsSegmen & { onSimpan: () => void }) {
  const waktu = useWaktuMeja();
  const { hasil, path, muatUlang } = useKontenSegmen(segmen.id, accessToken);
  const topik = segmen.topik ?? meja.topik;
  let isi: ReactNode = <p role="status">Memuat slide…</p>;
  if (hasil && "gagal" in hasil) {
    isi = <GagalKonten pesan={hasil.gagal} cobaLagi={() => muatUlang(n => n + 1)} />;
  } else if (hasil?.data.aktivitas === "presentasi") {
    const data = hasil.data;
    const terkunci = alasanKontenTerkunci(meja, segmen.status, waktu) ?? (data.terkunci ? "Konten Presentasi sudah terkunci." : null);
    isi = <EditorSlide topik={meja.topik} mapel={meja.mapel} terkunci={terkunci} sumberAwal={data.sumber ?? undefined} awal={data.slide}
      // Draf slide dari Gemini (POST /konten/generate, Dev 5); baru tersimpan saat Host menekan Simpan.
      saran={async () => {
        try {
          const { draf } = await requestMeja(`${path}/generate`, GenerateKontenRespons, {
            token: accessToken, method: "POST", body: { aktivitas: "presentasi" },
          });
          return draf.aktivitas === "presentasi" ? draf.slide : [];
        } catch (e) {
          throw new Error(pesanGagal(e));
        }
      }}
      simpan={async (slide, sumber) => {
        try {
          await requestMeja(path, KontenSegmen, {
            token: accessToken, method: "PUT", body: SimpanPresentasiBody.parse({ aktivitas: "presentasi", sumber, slide }),
          });
          onSimpan();
        } catch (e) {
          return pesanGagal(e);
        }
      }} />;
  } else if (hasil) {
    isi = <p role="alert">Segmen ini bukan Presentasi.</p>;
  }
  return <HalamanKonten judul="Sunting presentasi" topik={topik} onBack={onBack}>{isi}</HalamanKonten>;
}

function keKontenPenampil(data: KontenPenampilSegmen): { konten: KontenPenampil; tampilan: TampilanChallenge } {
  const tampilan: TampilanChallenge = { indeks: data.indeksTampil, jawabanDibuka: [] };
  const sumber = data.sumber ?? "manual";
  switch (data.aktivitas) {
    case "presentasi": return { konten: { aktivitas: data.aktivitas, sumber, slide: data.slide }, tampilan };
    case "diskusi": return { konten: { aktivitas: data.aktivitas, sumber, pemantik: data.pemantik }, tampilan };
    case "bedah_soal": return {
      konten: { aktivitas: data.aktivitas, sumber, item: data.item.map(item => ({ ...item, jawaban: item.jawaban ?? "" })) },
      tampilan: { ...tampilan, jawabanDibuka: data.item.flatMap((item, i) => item.dibuka ? [i] : []) },
    };
  }
}

export function PenampilSegmenLive({ meja, segmen, accessToken, onBack }: PropsSegmen) {
  const { hasil, muatUlang } = useKontenSegmen(segmen.id, accessToken);
  const { status, segmenAktifId } = meja.jam;
  const aktif = segmenAktifId === segmen.id && segmen.status === "berjalan"
    && (status === "berlangsung" || (status === "jeda" && segmen.aktivitas === "presentasi"));
  const [aksi, setAksi] = useState({ sibuk: false, gagal: "" });
  const topik = segmen.topik ?? meja.topik;
  const host = meja.saya.isHost || meja.saya.isCohost;

  useEffect(() => {
    const perbarui = () => muatUlang(n => n + 1);
    const lepas = dengarMeja(meja.id, {
      tampilan: (event) => { if (event.segmenId === segmen.id) perbarui(); },
      jawaban_dibuka: (event) => { if (event.segmenId === segmen.id) perbarui(); },
      tersambung: perbarui,
    });
    const timer = window.setInterval(perbarui, 5000);
    window.addEventListener("focus", perbarui);
    return () => {
      lepas();
      window.clearInterval(timer);
      window.removeEventListener("focus", perbarui);
    };
  }, [meja.id, segmen.id, muatUlang]);

  if (!hasil || "gagal" in hasil) {
    return <HalamanKonten judul={labelAktivitas[segmen.aktivitas]} topik={topik} onBack={onBack}>
      {hasil && "gagal" in hasil ? <GagalKonten pesan={hasil.gagal} cobaLagi={() => muatUlang(n => n + 1)} /> : <p role="status">Memuat konten…</p>}
    </HalamanKonten>;
  }

  const { konten, tampilan } = keKontenPenampil(hasil.data);
  const pratinjau = host && konten.aktivitas === "presentasi" && !aktif;
  const jumlah = jumlahItemPenampil(konten);
  if (!jumlah) {
    return <HalamanKonten judul={labelAktivitas[segmen.aktivitas]} topik={topik} onBack={onBack}><p>Belum ada konten.</p></HalamanKonten>;
  }

  async function kirim(permintaan: () => Promise<unknown>) {
    if (!host || !aktif || aksi.sibuk) return;
    setAksi({ sibuk: true, gagal: "" });
    try {
      await permintaan();
      muatUlang(n => n + 1);
      setAksi({ sibuk: false, gagal: "" });
    } catch (e) {
      setAksi({ sibuk: false, gagal: pesanGagal(e) });
    }
  }

  return <PenampilChallenge key={pratinjau ? "pratinjau" : "tersinkron"} konten={konten} tampilan={tampilan} topik={topik} host={host}
    bolehKendalikan={host && (aktif || pratinjau)} pratinjau={pratinjau} sibuk={aksi.sibuk} gagal={aksi.gagal} onBack={onBack}
    onPindah={(arah) => {
      const indeks = Math.min(tampilan.indeks, jumlah - 1) + arah;
      if (indeks < 0 || indeks >= jumlah) return;
      void kirim(() => requestMeja(`/api/segmen/${segmen.id}/tampilan`, TampilanRespons, {
        token: accessToken, method: "POST", body: { indeks },
      }));
    }}
    onBukaJawaban={(indeks) => {
      if (hasil.data.aktivitas !== "bedah_soal") return;
      const item = hasil.data.item[indeks];
      if (item) void kirim(() => requestMeja(`/api/segmen/${segmen.id}/bedah-soal/${item.id}/buka`, BukaJawabanRespons, {
        token: accessToken, method: "POST",
      }));
    }} />;
}

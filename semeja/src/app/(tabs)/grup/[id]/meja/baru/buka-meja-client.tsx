"use client";

import { TombolNavigasi } from "@/components/navigasi/TombolNavigasi";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { z } from "zod";
import type { ProfilRingkas } from "@/contracts/akun";
import { Id } from "@/contracts/common";
import { Anggota, GrupDetail, RakItemRingkas } from "@/contracts/grup";
import type { BuatMejaBody } from "@/contracts/meja";
import { pesanGagal, requestMeja } from "@/lib/meja-client";
import type { RencanaMejaPreview } from "../../../../_meja/buka-meja-contoh";
import { formatJamMeja, formatTanggalMeja } from "../../../../_meja/jadwal-meja";
import { useStudyPreview } from "../../../../_study/study-preview";
import { FormRencanaMeja } from "../../../_ui/buka-meja-form";
import styles from "../../../_ui/buka-meja.module.css";

type Muat = { grup: GrupDetail; anggota: ProfilRingkas[]; rak: RakItemRingkas[] } | { gagal: string } | null;

// Body POST dari isian form
const keBody = (r: RencanaMejaPreview): BuatMejaBody => ({
  mapel: r.mapel,
  topik: r.topik,
  mulaiRencana: r.mulaiRencana,
  tempatId: r.tempat.id,
  patokanTeks: r.patokanTeks,
  patokanFotoPath: r.patokanFotoPath ?? undefined,
  suasana: r.suasana,
  cohostId: r.cohost?.id,
  segmen: r.segmen.map(({ aktivitas, durasiRencanaMenit, catatan, topik }) => ({ aktivitas, durasiRencanaMenit, catatan, topik: topik ?? null })),
  materiRakIds: r.materi.map((m) => m.id), // urutan = urutan tampil di halaman Meja
});

// Form Buka Meja dengan data sungguhan: Grup + anggota dari API Dev 2, simpan ke POST /api/groups/:id/meja
export function BukaMejaClient({ grupId }: { grupId: string }) {
  const router = useRouter();
  const { accessToken, profil } = useStudyPreview();
  const [muat, setMuat] = useState<Muat>(null);
  const [ulangan, setUlangan] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const opsi = { token: accessToken, signal: controller.signal };
    Promise.all([
      requestMeja(`/api/groups/${grupId}`, GrupDetail, opsi),
      requestMeja(`/api/groups/${grupId}/members`, z.array(Anggota), opsi),
      // Pilihan Materi Meja dari Rak Grup; materi opsional, jadi Rak yang gagal dimuat tidak menggagalkan form
      requestMeja(`/api/groups/${grupId}/rak`, z.array(RakItemRingkas), opsi).catch(() => []),
    ])
      .then(([grup, anggota, rak]) => setMuat({ grup, anggota: anggota.map((a) => a.profil).filter((p) => p.id !== profil.id), rak }))
      .catch((e) => {
        if (!controller.signal.aborted) setMuat({ gagal: pesanGagal(e) });
      });
    return () => controller.abort();
  }, [grupId, accessToken, profil.id, ulangan]);

  if (!muat) return <p role="status">Memuat Grup…</p>;
  if ("gagal" in muat) {
    return (
      <Pesan judul="Grup belum bisa dimuat" teks={muat.gagal}>
        <button type="button" className={styles.secondary} onClick={() => { setMuat(null); setUlangan((n) => n + 1); }}>Coba lagi</button>
      </Pesan>
    );
  }

  const { grup, anggota, rak } = muat;
  if (grup.saya.dibekukanSampai) {
    const sampai = new Date(grup.saya.dibekukanSampai);
    return <Pesan judul="Belum bisa membuka Meja" teks={`Anda dibekukan di ${grup.nama} sampai ${formatTanggalMeja.format(sampai)} · ${formatJamMeja.format(sampai)} WIB.`} />;
  }
  if (!grup.saya.bolehBukaMeja) {
    return <Pesan judul="Belum bisa membuka Meja" teks={`Minta pemilik ${grup.nama} memberi izin buka Meja untukmu.`} />;
  }

  return (
    <FormRencanaMeja
      grup={{ id: grup.id, nama: grup.nama, visibilitas: grup.visibilitas }}
      anggota={anggota}
      rak={rak}
      accessToken={accessToken}
      onBack={() => router.push("/grup")}
      onSimpan={async (rencana) => {
        try {
          const meja = await requestMeja(`/api/groups/${grupId}/meja`, z.object({ id: Id }), { token: accessToken, method: "POST", body: keBody(rencana) });
          router.push(`/meja/${meja.id}`);
          return null;
        } catch (e) {
          return pesanGagal(e);
        }
      }}
    />
  );
}

function Pesan({ judul, teks, children }: { judul: string; teks: string; children?: ReactNode }) {
  return (
    <div className={styles.page}>
      <TombolNavigasi href="/grup">Daftar grup</TombolNavigasi>
      <h1 className="page-title">{judul}</h1>
      <section className="retro-panel">
        <div className={styles.body}>
          <p role="alert">{teks}</p>
          {children}
        </div>
      </section>
    </div>
  );
}

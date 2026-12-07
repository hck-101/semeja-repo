"use client";
// Detail Meja: ambil MejaDetail, lalu tampilkan tombol sesuai posisi saya (Host, peserta, pengunjung)
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { MejaDetail } from "@/contracts";
import { Layar, LayarPesan, Lencana, Tombol } from "@/components/ui";
import { ErrorApi, panggilApi } from "@/lib/klien-api";
import { pesanError } from "@/lib/meja/pesan-error";
import { formatJam, formatTanggal, LABEL_STATUS } from "@/lib/meja/tampilan";
import { KartuHost, KartuWaktu, KotakLokasi, PanelMateri, PanelRundown } from "./bagian-meja";

type Muat = { status: "memuat" } | { status: "gagal"; pesan: string } | { status: "siap"; meja: MejaDetail };

export function DetailMeja() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [versi, setVersi] = useState(0);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  // versi naik setelah gabung/batal gabung supaya data dimuat ulang
  useEffect(() => {
    let aktif = true;
    panggilApi<MejaDetail>(`/meja/${id}`)
      .then((meja) => aktif && setMuat({ status: "siap", meja }))
      .catch((e) => aktif && setMuat({ status: "gagal", pesan: pesanGagalMuat(e) }));
    return () => {
      aktif = false;
    };
  }, [id, versi]);

  if (muat.status === "memuat") return <LayarPesan judul="Detail Meja" menu="peta" pesan="Memuat Meja…" />;
  if (muat.status === "gagal") return <LayarPesan judul="Detail Meja" menu="peta" pesan={muat.pesan} kembali="/peta" labelKembali="Kembali ke Peta" />;

  const { meja } = muat;
  const { saya, keanggotaan } = meja;
  const pengelola = saya.isHost || saya.isCohost;
  const tutup = meja.status === "selesai" || meja.status === "dibatalkan";
  const namaTempat = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat.nama : meja.lokasi.area.label;

  // Gabung/batal gabung (endpoint dibuat di Hari 3), lalu muat ulang detail
  async function jalankan(method: "POST" | "DELETE") {
    setSibuk(true);
    setPesan(null);
    try {
      await panggilApi(`/meja/${id}/join`, { method });
      setVersi((v) => v + 1);
    } catch (e) {
      setPesan(pesanError(e));
    } finally {
      setSibuk(false);
    }
  }

  const lencana: ReactNode[] = [];
  if (saya.isHost) lencana.push(<Lencana key="peran" warna="pale-peach">Host</Lencana>);
  else if (saya.isCohost) lencana.push(<Lencana key="peran" warna="pale-peach">Co-host</Lencana>);
  else if (saya.sudahGabung) lencana.push(<Lencana key="peran" warna="teal">{saya.checkinAt ? "Sudah check-in" : "Terdaftar"}</Lencana>);
  else lencana.push(<Lencana key="peran">{meja.grup.visibilitas === "publik" ? "Meja publik" : "Meja privat"}</Lencana>);
  if (meja.status !== "terjadwal") lencana.push(<Lencana key="status" warna="cream">{LABEL_STATUS[meja.status]}</Lencana>);

  // Tombol utama + catatan, sesuai posisi saya terhadap Meja ini
  let catatan: string | null = null;
  let tombol: ReactNode = null;
  let tautanGrup = false;
  if (tutup) {
    tautanGrup = true;
    catatan = meja.status === "selesai" ? "Meja ini sudah selesai." : "Meja ini dibatalkan Host.";
  } else if (pengelola) {
    tombol = <Tombol onClick={() => router.push(`/meja/${id}/qr`)}>Tampilkan QR kedatangan</Tombol>;
  } else if (keanggotaan.dibekukanSampai) {
    catatan = `Kamu dibekukan di Grup ini sampai ${formatTanggal(keanggotaan.dibekukanSampai)} ${formatJam(keanggotaan.dibekukanSampai)} WIB.`;
  } else if (saya.sudahGabung) {
    if (saya.checkinAt) catatan = `Kamu check-in pukul ${formatJam(saya.checkinAt)} WIB.`;
    else
      tombol = (
        <>
          <Tombol onClick={() => router.push(`/meja/${id}/checkin`)}>Check-in QR</Tombol>
          <Tombol varian="teks" className="lg:self-start" disabled={sibuk} onClick={() => jalankan("DELETE")}>
            {sibuk ? "Membatalkan…" : "Batal gabung"}
          </Tombol>
        </>
      );
  } else if (meja.grup.visibilitas === "privat" && !keanggotaan.isAnggota) {
    tautanGrup = true;
    catatan = "Meja ini milik Grup privat. Jadi anggota Grup dulu untuk bisa gabung.";
  } else {
    tombol = (
      <Tombol disabled={sibuk} onClick={() => jalankan("POST")}>
        {sibuk ? "Bergabung…" : "Gabung Meja"}
      </Tombol>
    );
  }

  return (
    <Layar
      menu="peta"
      judulHeader="Peta Meja"
      kembali="/peta"
      remah={[{ label: "Peta Meja", href: "/peta" }, { label: "Detail Meja" }]}
      aksiAtas={pengelola ? <Lencana warna="pale-peach">{saya.isHost ? "Host" : "Co-host"}</Lencana> : undefined}
      judul={meja.topik}
      sub={
        <>
          <span className="font-bold text-teal lg:font-normal lg:text-redup">
            {meja.grup.nama} · <span className="lg:hidden">{meja.grup.visibilitas === "publik" ? "Publik" : "Privat"}</span>
            <span className="hidden lg:inline">{namaTempat}</span>
          </span>
          <span className="mt-1 block lg:hidden">
            {formatTanggal(meja.mulaiRencana)} · {formatJam(meja.mulaiRencana)}–{formatJam(meja.selesaiRencana)} WIB
          </span>
        </>
      }
      samping={
        <>
          <KartuWaktu
            meja={meja}
            lencana={lencana}
            catatan={
              <>
                {catatan && <p className="text-sm">{catatan}</p>}
                {pesan && (
                  <p role="alert" className="text-sm font-bold text-merah">
                    {pesan}
                  </p>
                )}
                {tautanGrup && (
                  <Link href={`/grup/${meja.grup.id}`} className="text-sm font-bold text-kepala-panel hover:underline">
                    Lihat Grup
                  </Link>
                )}
              </>
            }
          />
          <KartuHost meja={meja} />
        </>
      }
      aksi={tombol ?? undefined}
    >
      <KotakLokasi meja={meja} />
      <PanelRundown meja={meja} pengelola={pengelola} />
      <PanelMateri meja={meja} />
    </Layar>
  );
}

// 404 dipakai untuk Meja yang tidak ada maupun diblokir Host (sengaja sama, supaya tidak bocor)
function pesanGagalMuat(e: unknown): string {
  if (e instanceof ErrorApi && (e.code === "NOT_FOUND" || e.code === "BLOCKED")) return "Meja tidak ditemukan atau sudah tidak tersedia.";
  return pesanError(e);
}

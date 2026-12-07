"use client";
// Layar "Meja terbit" setelah POST berhasil: ringkasan Meja + langkah berikutnya untuk Host
import { useRouter } from "next/navigation";
import { Check } from "pixelarticons/react/Check.js";
import { MapPin } from "pixelarticons/react/MapPin.js";
import { QrCode } from "pixelarticons/react/QrCode.js";
import { WarningDiamond } from "pixelarticons/react/WarningDiamond.js";
import { AKTIVITAS_CHALLENGE, type MejaDetail } from "@/contracts";
import { Kartu, KartuBaris, Layar, Tombol, type Remah } from "@/components/ui";
import { formatJam, formatTanggal } from "@/lib/meja/tampilan";

export function MejaTerbit({ meja, remah }: { meja: MejaDetail; remah: Remah[] }) {
  const router = useRouter();
  const keGrup = `/grup/${meja.grup.id}`;
  const tempat = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat.nama : meja.lokasi.area.label;
  const tanpaKonten = meja.segmen.filter((s) => (AKTIVITAS_CHALLENGE as readonly string[]).includes(s.aktivitas) && s.jumlahKonten === 0).length;

  return (
    <Layar
      menu="grup"
      judulHeader="Buka Meja"
      kembali={keGrup}
      remah={remah}
      judul="Meja terbit"
      sub={`${meja.grup.nama} · Anggota Grup sudah bisa melihat Meja ini.`}
      aksi={
        <>
          <Tombol onClick={() => router.push(`/meja/${meja.id}`)}>Lihat halaman Meja</Tombol>
          <Tombol varian="teks" className="lg:self-start" onClick={() => router.push(keGrup)}>
            Kembali ke Grup
          </Tombol>
        </>
      }
    >
      <Kartu warna="teal" className="border-t-[6px] border-t-bingkai px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-bold tracking-widest uppercase opacity-70">Meja {meja.grup.visibilitas} terbuka</p>
          <Check className="size-6 shrink-0" />
        </div>
        <h2 className="mt-2 font-judul text-[32px] leading-tight font-bold">{meja.topik}</h2>
        <p className="mt-3 text-sm">
          {formatTanggal(meja.mulaiRencana)} · {formatJam(meja.mulaiRencana)} WIB · {tempat}
        </p>
      </Kartu>

      <KartuBaris ikon={<MapPin className="size-5" />} warnaIkon="pale-peach" judul="Lihat di Peta" keterangan={`Peserta menemukan Meja dari titik ${tempat}.`} href="/peta" />
      <KartuBaris ikon={<QrCode className="size-5" />} warnaIkon="lavender" judul="QR kedatangan" keterangan="Siapkan QR untuk peserta di lokasi." href={`/meja/${meja.id}/qr`} />
      {tanpaKonten > 0 && (
        <KartuBaris
          ikon={<WarningDiamond className="size-5" />}
          warnaIkon="peach"
          judul="Siapkan konten Challenge"
          keterangan={`${tanpaKonten} segmen Challenge belum ada kontennya. Siapkan sebelum Meja dimulai.`}
          href={`/meja/${meja.id}`}
        />
      )}
    </Layar>
  );
}

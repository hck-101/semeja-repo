"use client";
// Sub-layar "Pilih lokasi": cari lewat Geoapify (endpoint Dev 4), cek tempat umum untuk Grup publik
import { useEffect, useState } from "react";
import type { z } from "zod";
import { MapPin } from "pixelarticons/react/MapPin.js";
import { Search } from "pixelarticons/react/Search.js";
import type { GrupDetail, SaranTempat, Tempat } from "@/contracts";
import { Input, Kartu, KartuBaris, Layar, Tombol, type Remah } from "@/components/ui";
import { panggilApi } from "@/lib/klien-api";
import { pesanError } from "@/lib/meja/pesan-error";

type Saran = z.infer<typeof SaranTempat>;

type Props = { grup: GrupDetail; awal: Tempat | null; remah: Remah[]; onKembali: () => void; onPakai: (tempat: Tempat) => void };

export function PilihLokasi({ grup, awal, remah, onKembali, onPakai }: Props) {
  const [q, setQ] = useState(awal?.nama ?? "");
  const [hasil, setHasil] = useState<{ kata: string; saran: Saran[] } | null>(null);
  const [mencari, setMencari] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [dipilih, setDipilih] = useState<Tempat | null>(awal);
  const [memeriksa, setMemeriksa] = useState<string | null>(null);

  const kata = q.trim();
  const publik = grup.visibilitas === "publik";
  const ditolak = Boolean(dipilih && publik && !dipilih.isPublik);
  const saran = kata.length >= 2 && hasil?.kata === kata ? hasil.saran : [];

  // Tunggu 300 ms setelah berhenti mengetik supaya tidak memanggil Geoapify tiap huruf
  useEffect(() => {
    if (kata.length < 2) return;
    let aktif = true;
    const jeda = setTimeout(() => {
      setMencari(true);
      setPesan(null);
      panggilApi<Saran[]>(`/places/autocomplete?q=${encodeURIComponent(kata)}`)
        .then((s) => aktif && setHasil({ kata, saran: s }))
        .catch((e) => aktif && setPesan(pesanError(e)))
        .finally(() => aktif && setMencari(false));
    }, 300);
    return () => {
      aktif = false;
      clearTimeout(jeda);
    };
  }, [kata]);

  // Detail tempat (termasuk isPublik) baru diketahui setelah resolve
  function pilih(s: Saran) {
    setMemeriksa(s.placeId);
    setPesan(null);
    panggilApi<Tempat>("/places/resolve", { method: "POST", body: { placeId: s.placeId } })
      .then(setDipilih)
      .catch((e) => setPesan(pesanError(e)))
      .finally(() => setMemeriksa(null));
  }

  return (
    <Layar
      menu="grup"
      judulHeader="Buka Meja"
      kembali={onKembali}
      remah={remah}
      judul="Pilih lokasi"
      sub={publik ? "Pilih tempat umum untuk mengadakan Meja." : "Cari tempat untuk mengadakan Meja."}
      aksi={
        <>
          <Tombol disabled={!dipilih || ditolak} onClick={() => dipilih && onPakai(dipilih)}>
            {dipilih && !ditolak ? `Pakai ${dipilih.nama}` : "Pilih salah satu tempat"}
          </Tombol>
          <Tombol varian="teks" className="hidden lg:block lg:self-start" onClick={onKembali}>
            Kembali ke form
          </Tombol>
        </>
      }
    >
      <Input label="Nama atau alamat" value={q} placeholder="Misal: KCF Kemang" ikon={<Search className="size-5" />} autoFocus onChange={(e) => setQ(e.target.value)} />

      {mencari && <p className="text-sm text-redup">Mencari tempat…</p>}
      {pesan && (
        <p role="alert" className="text-sm font-bold text-peach">
          {pesan}
        </p>
      )}
      {!mencari && hasil?.kata === kata && saran.length === 0 && <p className="text-sm text-redup">Tidak ada tempat yang cocok.</p>}

      {saran.length > 0 && (
        <ul className="flex flex-col gap-3">
          {saran.map((s, i) => (
            <li key={s.placeId}>
              <KartuBaris
                ikon={<MapPin className="size-5" />}
                warnaIkon={i % 2 ? "lavender" : "pale-peach"}
                warna={dipilih?.placeId === s.placeId ? "cream" : "paper"}
                judul={s.judul}
                keterangan={memeriksa === s.placeId ? "Memeriksa tempat…" : s.subjudul}
                onClick={() => pilih(s)}
              />
            </li>
          ))}
        </ul>
      )}

      {dipilih && (
        <Kartu warna={ditolak ? "gelap" : "teal"} className="px-4 py-3 text-sm">
          {ditolak ? (
            <p className="font-bold text-peach">Grup publik hanya bisa memakai tempat umum. {dipilih.nama} bukan tempat umum.</p>
          ) : (
            <p>
              <span className="font-bold">Dipilih: {dipilih.nama}</span> · {dipilih.alamat}
            </p>
          )}
        </Kartu>
      )}
    </Layar>
  );
}

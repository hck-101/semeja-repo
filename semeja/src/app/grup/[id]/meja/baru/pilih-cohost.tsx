"use client";
// Sub-layar "Pilih co-host": anggota Grup selain saya (endpoint anggota milik Dev 2)
import { useEffect, useState } from "react";
import type { z } from "zod";
import { User } from "pixelarticons/react/User.js";
import { Users } from "pixelarticons/react/Users.js";
import type { Anggota, GrupDetail, ProfilRingkas } from "@/contracts";
import { KartuBaris, Layar, Tombol, type Remah } from "@/components/ui";
import { panggilApi } from "@/lib/klien-api";
import { pesanError } from "@/lib/meja/pesan-error";

type DataAnggota = z.infer<typeof Anggota>;

type Props = {
  grup: GrupDetail;
  userId: string;
  awal: ProfilRingkas | null;
  remah: Remah[];
  onKembali: () => void;
  onPilih: (cohost: ProfilRingkas | null) => void;
};

export function PilihCohost({ grup, userId, awal, remah, onKembali, onPilih }: Props) {
  const [daftar, setDaftar] = useState<DataAnggota[] | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [dipilih, setDipilih] = useState<ProfilRingkas | null>(awal);

  useEffect(() => {
    let aktif = true;
    panggilApi<DataAnggota[]>(`/groups/${grup.id}/members`)
      .then((d) => aktif && setDaftar(d.filter((a) => a.profil.id !== userId)))
      .catch((e) => aktif && setPesan(pesanError(e)));
    return () => {
      aktif = false;
    };
  }, [grup.id, userId]);

  return (
    <Layar
      menu="grup"
      judulHeader="Buka Meja"
      kembali={onKembali}
      remah={remah}
      judul="Pilih co-host"
      sub="Co-host dapat menampilkan QR dan mengatur segmen."
      aksi={
        <>
          <Tombol disabled={!dipilih} onClick={() => onPilih(dipilih)}>
            {dipilih ? `Pilih ${dipilih.nama}` : "Pilih co-host"}
          </Tombol>
          <Tombol varian="teks" className="lg:self-start" onClick={() => onPilih(null)}>
            Tanpa co-host
          </Tombol>
        </>
      }
    >
      {!daftar && !pesan && <p className="text-sm text-redup">Memuat anggota…</p>}
      {pesan && (
        <p role="alert" className="text-sm font-bold text-peach">
          {pesan}
        </p>
      )}
      {daftar?.length === 0 && <p className="text-sm text-redup">Belum ada anggota lain di Grup ini.</p>}

      {daftar && daftar.length > 0 && (
        <ul className="flex flex-col gap-3">
          {daftar.map((a, i) => (
            <li key={a.profil.id}>
              <KartuBaris
                ikon={i % 2 ? <User className="size-5" /> : <Users className="size-5" />}
                warnaIkon={i % 2 ? "teal" : "lavender"}
                warna={dipilih?.id === a.profil.id ? "cream" : "paper"}
                judul={a.profil.nama}
                keterangan={`@${a.profil.username} · ${a.peran === "owner" ? "Owner" : "Anggota"} ${grup.nama}`}
                onClick={() => setDipilih(a.profil)}
              />
            </li>
          ))}
        </ul>
      )}
    </Layar>
  );
}

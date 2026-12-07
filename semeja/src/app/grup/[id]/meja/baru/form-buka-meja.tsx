"use client";
// Form Buka Meja: satu state isian, sub-layar (lokasi, patokan, segmen, co-host) berganti tanpa pindah halaman
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { z } from "zod";
import { Search } from "pixelarticons/react/Search.js";
import { Target } from "pixelarticons/react/Target.js";
import { Users } from "pixelarticons/react/Users.js";
import type { BuatMejaBody, GrupDetail, MejaDetail, ProfilRingkas, Tempat } from "@/contracts";
import { AreaTeks, Input, IsianTombol, KartuBaris, Layar, LayarPesan, Lencana, Panel, Pilihan, Tombol, type Remah } from "@/components/ui";
import { ErrorApi, panggilApi } from "@/lib/klien-api";
import { pesanError } from "@/lib/meja/pesan-error";
import { formatJam, formatMenit, formatTanggal, isianAwalWaktu, keIsoWib, LABEL_AKTIVITAS, PILIHAN_DURASI, tambahMenit, WARNA_AKTIVITAS } from "@/lib/meja/tampilan";
import { supabase } from "@/lib/supabase";
import { AturSegmen, type SegmenForm } from "./atur-segmen";
import { MejaTerbit } from "./meja-terbit";
import { PilihCohost } from "./pilih-cohost";
import { PilihLokasi } from "./pilih-lokasi";

type Isian = {
  mapel: string;
  topik: string;
  tanggal: string;
  jam: string;
  tempat: Tempat | null;
  patokan: string;
  suasana: string;
  cohost: ProfilRingkas | null;
  segmen: SegmenForm[];
  durasiMandiri: number;
};

type Tampil =
  | { nama: "form" | "lokasi" | "patokan" | "cohost" }
  | { nama: "segmen"; indeks: number | null }
  | { nama: "terbit"; meja: MejaDetail };

type Muat = { status: "memuat" } | { status: "gagal"; pesan: string } | { status: "siap"; grup: GrupDetail; userId: string };

type Galat = Partial<Record<"mapel" | "topik" | "waktu" | "lokasi" | "rundown" | "cohost" | "umum", string>>;

const TOLERANSI_MULAI_MS = 5 * 60_000;
const MAKS_TOTAL_MENIT = 12 * 60;

export function FormBukaMeja() {
  const { id: grupId } = useParams<{ id: string }>();
  const router = useRouter();
  const [muat, setMuat] = useState<Muat>({ status: "memuat" });
  const [isian, setIsian] = useState<Isian | null>(null);
  const [tampil, setTampil] = useState<Tampil>({ nama: "form" });
  const [galat, setGalat] = useState<Galat>({});
  const [kirim, setKirim] = useState(false);

  // Detail Grup (nama, visibilitas, izin saya) + id saya untuk menyaring daftar co-host
  useEffect(() => {
    let aktif = true;
    Promise.all([panggilApi<GrupDetail>(`/groups/${grupId}`), supabase.auth.getSession()])
      .then(([grup, { data }]) => {
        if (!aktif) return;
        setMuat({ status: "siap", grup, userId: data.session?.user.id ?? "" });
        setIsian({ ...isianAwalWaktu(new Date()), mapel: "", topik: "", tempat: null, patokan: "", suasana: "", cohost: null, segmen: [], durasiMandiri: 60 });
      })
      .catch((e) => aktif && setMuat({ status: "gagal", pesan: pesanError(e) }));
    return () => {
      aktif = false;
    };
  }, [grupId]);

  const keGrup = `/grup/${grupId}`;
  const pesanLayar = (pesan?: string) => <LayarPesan judul="Buka Meja" menu="grup" pesan={pesan ?? "Memuat data Grup…"} kembali={keGrup} labelKembali="Kembali ke Grup" />;
  if (muat.status === "memuat") return pesanLayar();
  if (muat.status === "gagal") return pesanLayar(muat.pesan);
  if (!isian) return pesanLayar();

  // Server tetap mengecek ulang; ini hanya supaya pengguna tidak mengisi form yang pasti ditolak
  const { grup, userId } = muat;
  if (!grup.saya.bolehBukaMeja) return pesanLayar("Kamu belum punya izin membuka Meja di Grup ini. Minta izin ke Owner.");
  if (grup.saya.dibekukanSampai) {
    const sampai = `${formatTanggal(grup.saya.dibekukanSampai)} ${formatJam(grup.saya.dibekukanSampai)} WIB`;
    return pesanLayar(`Kamu dibekukan di Grup ini sampai ${sampai}, jadi belum bisa membuka Meja.`);
  }

  // Mengubah isian sekaligus menghapus pesan error isian itu
  const ubah = (p: Partial<Isian>, galatDihapus?: keyof Galat) => {
    setIsian((s) => (s ? { ...s, ...p } : s));
    if (galatDihapus) setGalat((g) => ({ ...g, [galatDihapus]: undefined }));
  };
  const keForm = () => setTampil({ nama: "form" });
  const remah: Remah[] = [{ label: "Grup belajar", href: "/grup" }, { label: grup.nama, href: keGrup }, { label: "Buka Meja" }];

  // Tanpa rundown, Meja berisi satu segmen Belajar mandiri sesuai durasi pilihan Host
  const segmenKirim: SegmenForm[] = isian.segmen.length
    ? isian.segmen
    : [{ kunci: "mandiri", aktivitas: "belajar_mandiri", durasiRencanaMenit: isian.durasiMandiri, catatan: "", topik: "" }];
  const totalMenit = segmenKirim.reduce((n, s) => n + s.durasiRencanaMenit, 0);
  const mulaiIso = keIsoWib(isian.tanggal, isian.jam);
  const ringkasan = `${mulaiIso ? `Selesai otomatis pukul ${formatJam(tambahMenit(mulaiIso, totalMenit))} WIB · ` : ""}Total ${formatMenit(totalMenit)}`;

  async function bukaMeja(sekarang: number) {
    if (!isian) return;
    const g = periksa(isian, mulaiIso, totalMenit, sekarang);
    setGalat(g);
    if (Object.keys(g).length > 0 || !mulaiIso || !isian.tempat) return;

    const body: z.input<typeof BuatMejaBody> = {
      mapel: isian.mapel.trim(),
      topik: isian.topik.trim(),
      mulaiRencana: mulaiIso,
      tempatId: isian.tempat.id,
      segmen: segmenKirim.map((s) => ({
        aktivitas: s.aktivitas,
        durasiRencanaMenit: s.durasiRencanaMenit,
        catatan: s.catatan.trim() || null,
        topik: s.topik.trim() || null,
      })),
      patokanTeks: isian.patokan.trim() || undefined,
      suasana: isian.suasana.trim() || undefined,
      cohostId: isian.cohost?.id,
    };

    setKirim(true);
    try {
      const meja = await panggilApi<MejaDetail>(`/groups/${grupId}/meja`, { method: "POST", body });
      setTampil({ nama: "terbit", meja });
    } catch (e) {
      setGalat(galatDariServer(e));
    } finally {
      setKirim(false);
    }
  }

  // ---------- Sub-layar ----------

  if (tampil.nama === "terbit") return <MejaTerbit meja={tampil.meja} remah={remah} />;

  if (tampil.nama === "lokasi") {
    return (
      <PilihLokasi
        grup={grup}
        awal={isian.tempat}
        remah={remah}
        onKembali={keForm}
        onPakai={(tempat) => {
          ubah({ tempat }, "lokasi");
          keForm();
        }}
      />
    );
  }

  if (tampil.nama === "cohost") {
    return (
      <PilihCohost
        grup={grup}
        userId={userId}
        awal={isian.cohost}
        remah={remah}
        onKembali={keForm}
        onPilih={(cohost) => {
          ubah({ cohost }, "cohost");
          keForm();
        }}
      />
    );
  }

  if (tampil.nama === "segmen") {
    const i = tampil.indeks;
    return (
      <AturSegmen
        key={i ?? "baru"}
        awal={i === null ? null : isian.segmen[i]}
        indeks={i}
        jumlah={isian.segmen.length}
        menitLain={isian.segmen.reduce((n, s, j) => (j === i ? n : n + s.durasiRencanaMenit), 0)}
        mulaiIso={mulaiIso}
        remah={remah}
        onKembali={keForm}
        onSimpan={(segmen, urutan) => {
          const daftar = isian.segmen.filter((_, j) => j !== i);
          daftar.splice(urutan - 1, 0, segmen);
          ubah({ segmen: daftar }, "rundown");
          keForm();
        }}
        onHapus={
          i === null
            ? undefined
            : () => {
                ubah({ segmen: isian.segmen.filter((_, j) => j !== i) });
                keForm();
              }
        }
      />
    );
  }

  if (tampil.nama === "patokan") {
    return (
      <Layar
        menu="grup"
        judulHeader="Buka Meja"
        kembali={keForm}
        remah={remah}
        judul="Patokan Meja"
        sub="Bantu peserta menemukan meja di lokasi."
        aksi={<Tombol onClick={keForm}>Simpan patokan</Tombol>}
      >
        <AreaTeks
          label="Petunjuk lokasi"
          value={isian.patokan}
          maxLength={200}
          placeholder="Misal: meja panjang dekat jendela, lantai 2."
          className="min-h-[120px]"
          onChange={(e) => ubah({ patokan: e.target.value })}
        />
      </Layar>
    );
  }

  // ---------- Form utama ----------

  // Jam mulai rencana tiap segmen = jam mulai Meja + durasi segmen sebelumnya
  const jadwal = isian.segmen.map((s, i) => {
    const menitSebelum = isian.segmen.slice(0, i).reduce((n, x) => n + x.durasiRencanaMenit, 0);
    return { s, mulai: mulaiIso ? tambahMenit(mulaiIso, menitSebelum) : null };
  });

  return (
    <Layar
      menu="grup"
      judulHeader={grup.nama}
      kembali={keGrup}
      remah={remah}
      aksiAtas={<Lencana warna="pale-peach">Host</Lencana>}
      judul="Buka Meja"
      sub={`${grup.nama} · Lengkapi lokasi, patokan, dan rundown.`}
      samping={
        <>
          <Panel
            judul="Rundown"
            aksi={
              <Tombol varian="teks" className="text-sm" onClick={() => setTampil({ nama: "segmen", indeks: null })}>
                + Segmen
              </Tombol>
            }
          >
            {jadwal.length > 0 ? (
              <ol>
                {jadwal.map(({ s, mulai }, i) => (
                  <li key={s.kunci} className="border-b border-garis-kartu last:border-0">
                    <button
                      type="button"
                      onClick={() => setTampil({ nama: "segmen", indeks: i })}
                      className="flex w-full items-start gap-3 px-3 py-2.5 text-left lg:px-0 lg:py-3.5"
                    >
                      <span className={`grid size-6 shrink-0 place-items-center border-2 border-ink text-xs font-bold ${WARNA_AKTIVITAS[s.aktivitas]}`}>{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{LABEL_AKTIVITAS[s.aktivitas]}</span>
                        {mulai && (
                          <span className="hidden truncate text-[13px] opacity-75 lg:block">
                            {formatJam(mulai)}
                            {(s.topik || s.catatan) && ` · ${s.topik || s.catatan}`}
                          </span>
                        )}
                      </span>
                      <span className="font-judul font-bold">{s.durasiRencanaMenit} m</span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="flex flex-col gap-3 px-3 py-3 [--warna-label:var(--color-ink)] lg:px-0 lg:py-4">
                <p className="text-[13px] opacity-75">Belum ada segmen. Tanpa rundown, Meja berisi satu segmen Belajar mandiri.</p>
                <Pilihan label="Durasi belajar mandiri" value={isian.durasiMandiri} onChange={(e) => ubah({ durasiMandiri: Number(e.target.value) }, "rundown")}>
                  {PILIHAN_DURASI.filter((m) => m >= 15).map((m) => (
                    <option key={m} value={m}>
                      {formatMenit(m)}
                    </option>
                  ))}
                </Pilihan>
              </div>
            )}
            <p className="hidden border-t border-garis-kartu py-4 text-[13px] opacity-75 lg:block">{ringkasan}</p>
          </Panel>
          <p className="-mt-2 text-sm text-redup lg:hidden">{ringkasan}</p>
          {galat.rundown && <p className="text-xs font-bold text-peach">{galat.rundown}</p>}
        </>
      }
      aksi={
        <>
          {galat.umum && (
            <p role="alert" className="w-full text-sm font-bold text-peach">
              {galat.umum}
            </p>
          )}
          {isian.tempat ? (
            <Tombol onClick={() => bukaMeja(Date.now())} disabled={kirim}>
              {kirim ? "Membuka Meja…" : "Buka Meja"}
            </Tombol>
          ) : (
            <Tombol onClick={() => setTampil({ nama: "lokasi" })}>Pilih lokasi</Tombol>
          )}
          <Tombol varian="teks" className="hidden lg:block lg:self-start" onClick={() => router.push(keGrup)}>
            Kembali ke Grup
          </Tombol>
        </>
      }
    >
      <Panel judul="Informasi Meja" isi="form" judulDiMobile={false}>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Mata pelajaran" value={isian.mapel} maxLength={60} placeholder="Misal: English" error={galat.mapel} onChange={(e) => ubah({ mapel: e.target.value }, "mapel")} />
          <Input label="Topik" value={isian.topik} maxLength={120} placeholder="Misal: Speaking practice" error={galat.topik} onChange={(e) => ubah({ topik: e.target.value }, "topik")} />
          <Input label="Tanggal" type="date" value={isian.tanggal} onChange={(e) => ubah({ tanggal: e.target.value }, "waktu")} />
          <Input label="Jam mulai (WIB)" type="time" step={300} value={isian.jam} onChange={(e) => ubah({ jam: e.target.value }, "waktu")} />
        </div>
        {galat.waktu && <p className="-mt-2 text-xs font-bold text-peach lg:text-merah">{galat.waktu}</p>}

        <IsianTombol
          label="Lokasi"
          nilai={isian.tempat ? `${isian.tempat.nama} · ${isian.tempat.kecamatan}` : ""}
          placeholder={grup.visibilitas === "publik" ? "Cari tempat umum" : "Cari tempat"}
          ikon={<Search className="size-5" />}
          error={galat.lokasi}
          onClick={() => setTampil({ nama: "lokasi" })}
        />

        <KartuBaris ikon={<Target className="size-5" />} judul="Patokan" keterangan={isian.patokan || "Tambah petunjuk menemukan Meja"} onClick={() => setTampil({ nama: "patokan" })} />

        <div className="grid grid-cols-2 gap-3">
          <Input label="Suasana" value={isian.suasana} maxLength={60} placeholder="Misal: Diskusi aktif" onChange={(e) => ubah({ suasana: e.target.value })} />
          <IsianTombol
            label="Co-host"
            nilai={isian.cohost?.nama}
            placeholder="Pilih (opsional)"
            ikon={<Users className="size-5" />}
            error={galat.cohost}
            onClick={() => setTampil({ nama: "cohost" })}
          />
        </div>
      </Panel>
    </Layar>
  );
}

// Cek isian sebelum dikirim (server tetap mengecek ulang dengan aturan yang sama)
function periksa(isian: Isian, mulaiIso: string | null, totalMenit: number, sekarang: number): Galat {
  const g: Galat = {};
  if (!isian.mapel.trim()) g.mapel = "Isi mata pelajaran";
  if (!isian.topik.trim()) g.topik = "Isi topik Meja";
  if (!mulaiIso) g.waktu = "Isi tanggal dan jam mulai";
  else if (Date.parse(mulaiIso) < sekarang - TOLERANSI_MULAI_MS) g.waktu = "Jam mulai sudah lewat";
  if (!isian.tempat) g.lokasi = "Pilih lokasi dulu";
  if (totalMenit > MAKS_TOTAL_MENIT) g.rundown = "Total rundown maksimal 12 jam";
  return g;
}

// Error dari server -> pesan di isian yang bersangkutan
function galatDariServer(e: unknown): Galat {
  const pesan = pesanError(e);
  if (!(e instanceof ErrorApi)) return { umum: pesan };
  if (e.code === "PLACE_NOT_PUBLIC" || e.code === "PLACE_NOT_FOUND") return { lokasi: pesan };
  if (e.code === "INVALID_TIME_RANGE") return { rundown: pesan };
  const f = e.fields ?? {};
  if (f.mulaiRencana) return { waktu: "Jam mulai sudah lewat" };
  if (f.cohostId) return { cohost: f.cohostId };
  if (Object.keys(f).some((k) => k.startsWith("segmen"))) return { rundown: "Periksa lagi isian rundown" };
  return { umum: pesan };
}

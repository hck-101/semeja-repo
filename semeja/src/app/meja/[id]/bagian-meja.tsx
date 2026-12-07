// Bagian tampilan Detail Meja (tanpa state): banner, lokasi & patokan, rundown, materi, waktu, host
import type { ReactNode } from "react";
import { FileText } from "pixelarticons/react/FileText.js";
import { Link as IkonLink } from "pixelarticons/react/Link.js";
import { MapPin } from "pixelarticons/react/MapPin.js";
import { MessageText } from "pixelarticons/react/MessageText.js";
import { Monitor } from "pixelarticons/react/Monitor.js";
import { Search } from "pixelarticons/react/Search.js";
import { AKTIVITAS_CHALLENGE, type MejaDetail, type Segmen } from "@/contracts";
import { Kartu, KartuBaris, Lencana, Panel } from "@/components/ui";
import { formatJam, formatTanggalPanjang, LABEL_AKTIVITAS, WARNA_AKTIVITAS } from "@/lib/meja/tampilan";

const LABEL_SEGMEN: Partial<Record<Segmen["status"], string>> = { berjalan: "Sekarang", selesai: "Selesai", dilewati: "Dilewati" };
const WARNA_INISIAL = ["bg-teal", "bg-pale-peach", "bg-lavender"];

// Kotak grup + banner + "Lokasi dan patokan"; non-anggota Grup privat hanya melihat area (ADR-0005)
export function KotakLokasi({ meja }: { meja: MejaDetail }) {
  const persis = meja.lokasi.tingkat === "persis" ? meja.lokasi.tempat : null;
  const area = meja.lokasi.tingkat === "area" ? meja.lokasi.area : null;

  return (
    <section className="lg:border-2 lg:border-ink lg:bg-panel lg:shadow-keras">
      <div className="hidden items-center justify-between border-b-2 border-ink bg-kepala-panel px-3.5 py-2.5 lg:flex">
        <h2 className="text-sm font-bold">{meja.grup.nama}</h2>
        <span aria-hidden className="size-2.5 bg-lavender" />
      </div>
      <Banner meja={meja} />
      <div className="flex flex-col gap-3 pt-4 lg:p-5">
        <div className="hidden items-center justify-between gap-3 lg:flex">
          <h3 className="font-pixel text-2xl font-semibold">Lokasi dan patokan</h3>
          {persis && <Lencana warna="pale-peach">{persis.nama}</Lencana>}
        </div>
        {persis && <KartuBaris ikon={<MapPin className="size-5" />} warnaIkon="pale-peach" judul={persis.nama} keterangan={persis.alamat} />}
        {area && (
          <KartuBaris
            ikon={<MapPin className="size-5" />}
            warnaIkon="pale-peach"
            judul={area.label}
            keterangan={`Kecamatan ${area.kecamatan} · Alamat persis terlihat setelah jadi anggota Grup`}
          />
        )}
        {meja.patokanTeks && (
          <KartuBaris
            ikon={<Search className="size-5" />}
            warna="lavender"
            warnaIkon="cream"
            judul="Patokan"
            keterangan={meja.patokanTeks}
          />
        )}
      </div>
    </section>
  );
}

// Foto patokan jika ada; kalau tidak, ilustrasi pixel meja belajar
function Banner({ meja }: { meja: MejaDetail }) {
  return (
    <div className="relative grid h-36 place-items-center overflow-hidden border-2 border-ink bg-panel2 bg-[linear-gradient(var(--color-garis)_1px,transparent_1px),linear-gradient(90deg,var(--color-garis)_1px,transparent_1px)] bg-size-[28px_28px] shadow-keras lg:h-40 lg:border-0 lg:border-b-2 lg:shadow-none">
      {meja.patokanFotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={meja.patokanFotoUrl} alt="Foto patokan Meja" className="absolute inset-0 size-full object-cover" />
      ) : (
        <div aria-hidden className="flex items-end gap-6 text-cream">
          <MessageText className="mb-12 size-10 text-peach" />
          <span className="grid size-24 place-items-center border-4 border-cream bg-teal/40">
            <Monitor className="size-14" />
          </span>
          <MessageText className="mb-16 size-10 -scale-x-100 text-peach" />
        </div>
      )}
      <span className="absolute top-3 left-3">
        <Lencana>{meja.grup.visibilitas === "publik" ? "Publik" : "Privat"}</Lencana>
      </span>
    </div>
  );
}

// Daftar segmen + jam mulai rencana; Host/co-host melihat peringatan segmen Challenge tanpa konten
export function PanelRundown({ meja, pengelola }: { meja: MejaDetail; pengelola: boolean }) {
  return (
    <Panel judul="Rundown">
      <ol>
        {meja.segmen.map((s) => {
          const challenge = (AKTIVITAS_CHALLENGE as readonly string[]).includes(s.aktivitas);
          const keterangan = s.topik || s.catatan;
          return (
            <li key={s.id} className="flex items-start gap-3 border-b border-garis-kartu px-3 py-2.5 last:border-0 lg:px-0 lg:py-3.5">
              <span className={`grid size-6 shrink-0 place-items-center border-2 border-ink text-xs font-bold ${WARNA_AKTIVITAS[s.aktivitas]}`}>{s.urutan}</span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-bold">
                  {LABEL_AKTIVITAS[s.aktivitas]}
                  {LABEL_SEGMEN[s.status] && <span className="border border-ink bg-cream px-1.5 text-[11px]">{LABEL_SEGMEN[s.status]}</span>}
                  {pengelola && challenge && s.jumlahKonten === 0 && <span className="border border-merah bg-pink px-1.5 text-[11px] text-merah">Belum ada konten</span>}
                </span>
                <span className="block text-[13px] opacity-75">
                  {formatJam(s.mulaiRencana)}
                  {keterangan && ` · ${keterangan}`}
                  {pengelola && challenge && s.jumlahKonten > 0 && ` · ${s.jumlahKonten} item`}
                </span>
              </span>
              <span className="font-judul font-bold">{s.durasiRencanaMenit} m</span>
            </li>
          );
        })}
      </ol>
      {meja.suasana && <p className="border-t border-garis-kartu px-3 py-3 text-[13px] opacity-75 lg:px-0 lg:py-4">Suasana: {meja.suasana}</p>}
    </Panel>
  );
}

// Materi dari Rak (server mengirim [] untuk non-anggota Grup)
export function PanelMateri({ meja }: { meja: MejaDetail }) {
  if (meja.materi.length === 0) return null;
  return (
    <Panel judul="Materi">
      <ul>
        {meja.materi.map((m) => {
          const tautan = m.url ?? m.fileUrl;
          const isi = (
            <span className="flex items-center gap-3 px-3 py-2.5 lg:px-0 lg:py-3.5">
              <span className="grid size-8 shrink-0 place-items-center border-2 border-ink bg-lavender">
                {m.jenis === "link" ? <IkonLink className="size-4" /> : <FileText className="size-4" />}
              </span>
              <span className="min-w-0 flex-1 truncate font-bold">{m.judul}</span>
            </span>
          );
          return (
            <li key={m.id} className="border-b border-garis-kartu last:border-0">
              {tautan ? (
                <a href={tautan} target="_blank" rel="noreferrer" className="block hover:underline">
                  {isi}
                </a>
              ) : (
                isi
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

// Kartu kanan: peran/status, tanggal & jam, siapa saja yang gabung
export function KartuWaktu({ meja, lencana, catatan }: { meja: MejaDetail; lencana: ReactNode; catatan?: ReactNode }) {
  const lain = meja.jumlahGabung - (meja.saya.sudahGabung ? 1 : 0);
  const teksGabung = meja.saya.sudahGabung
    ? lain > 0
      ? `Kamu dan ${lain} orang sudah gabung`
      : "Kamu sudah gabung"
    : meja.jumlahGabung > 0
      ? `${meja.jumlahGabung} orang sudah gabung`
      : "Belum ada yang gabung";

  return (
    <Kartu warna="paper" className="flex flex-col gap-4 px-5 py-5">
      <div className="flex flex-wrap gap-2">{lencana}</div>
      <div className="hidden lg:block">
        <p className="font-judul text-2xl font-bold">{formatTanggalPanjang(meja.mulaiRencana)}</p>
        <p className="mt-2 font-pixel text-[34px] leading-none font-bold">
          {formatJam(meja.mulaiRencana)}–{formatJam(meja.selesaiRencana)} WIB
        </p>
        <hr className="mt-5 border-garis-kartu" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {meja.peserta && meja.peserta.length > 0 && (
          <span className="flex gap-2">
            {meja.peserta.slice(0, 3).map((p, i) => (
              <span key={p.profil.id} title={p.profil.nama} className={`grid size-9 place-items-center border-2 border-ink text-sm font-bold ${WARNA_INISIAL[i]}`}>
                {p.profil.nama.charAt(0).toUpperCase()}
              </span>
            ))}
          </span>
        )}
        <p className="text-sm font-bold">{teksGabung}</p>
      </div>
      {catatan}
    </Kartu>
  );
}

// Kartu gelap: siapa Host dan co-host
export function KartuHost({ meja }: { meja: MejaDetail }) {
  return (
    <Kartu warna="gelap" className="border-l-4 border-l-teal px-4 py-4">
      <p className="font-judul text-lg font-bold">Host @{meja.host.username}</p>
      {meja.cohost && <p className="mt-0.5 text-sm font-bold">Co-host @{meja.cohost.username}</p>}
      <p className="mt-1 text-sm text-redup">{meja.grup.nama}</p>
    </Kartu>
  );
}

// Halaman contoh untuk mengecek komponen terhadap prototipe (mobile & desktop); boleh dihapus sebelum demo
import { Bell } from "pixelarticons/react/Bell.js";
import { Calendar } from "pixelarticons/react/Calendar.js";
import { Clock } from "pixelarticons/react/Clock.js";
import { Search } from "pixelarticons/react/Search.js";
import { User } from "pixelarticons/react/User.js";
import { AngkaTimer, AreaTeks, Input, Kartu, Layar, Lencana, Panel, Tombol } from "@/components/ui";

const RUNDOWN = [
  { no: 1, nama: "Diskusi", jam: "13.00", catatan: "Latihan percakapan", menit: 30 },
  { no: 2, nama: "Istirahat", jam: "13.30", catatan: "Jeda sebelum latihan", menit: 10 },
  { no: 3, nama: "Flashcard", jam: "13.40", catatan: "Discussion vocabulary", menit: 20 },
  { no: 4, nama: "Bedah soal", jam: "14.00", catatan: "Bahas jawaban latihan", menit: 40 },
];

export default function ContohUi() {
  return (
    <Layar
      menu="grup"
      judulHeader="English Club Jaksel"
      kembali="/"
      remah={[{ label: "Grup belajar", href: "/grup" }, { label: "Buka Meja" }]}
      aksiAtas={
        <>
          <Lencana warna="pale-peach">Host</Lencana>
          <span className="grid size-8 place-items-center border border-ink bg-lavender text-ink">
            <Bell className="size-5" />
          </span>
        </>
      }
      judul="Buka Meja"
      sub="English Club Jaksel · Lengkapi lokasi, patokan, dan rundown."
      samping={
        <>
        <Kartu warna="teal" className="px-4 py-4">
          <p className="text-xs font-bold tracking-wide uppercase opacity-70">Contoh angka timer</p>
          <AngkaTimer className="mt-2">12:05</AngkaTimer>
        </Kartu>
        <Panel judul="Rundown" aksi={<Tombol varian="teks" className="text-sm lg:hidden">+ Segmen</Tombol>}>
          <ul>
            {RUNDOWN.map((s) => (
              <li key={s.no} className="flex items-start gap-3 border-b border-garis-kartu px-3 py-2.5 last:border-0 lg:px-0 lg:py-3.5">
                <span className="grid size-6 shrink-0 place-items-center border-2 border-ink bg-lavender text-xs font-bold">{s.no}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{s.nama}</span>
                  <span className="hidden text-[13px] opacity-75 lg:block">
                    {s.jam} · {s.catatan}
                  </span>
                </span>
                <span className="font-judul font-bold">{s.menit} m</span>
              </li>
            ))}
          </ul>
          <p className="hidden border-t border-garis-kartu py-4 text-[13px] opacity-75 lg:block">Selesai otomatis pukul 14.40 WIB · 1 j 40 m</p>
        </Panel>
        </>
      }
      aksi={
        <>
          <Tombol>Pilih lokasi</Tombol>
          <Tombol varian="teks" className="lg:self-start">Kembali ke Grup</Tombol>
        </>
      }
    >
      <Panel judul="Informasi Meja" isi="form" judulDiMobile={false}>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Mata pelajaran" defaultValue="English" />
          <Input label="Topik" defaultValue="Speaking practice" />
          <Input label="Tanggal" defaultValue="Sab, 12 Desember" ikon={<Calendar className="size-5" />} />
          <Input label="Jam mulai" defaultValue="13.00 WIB" ikon={<Clock className="size-5" />} />
        </div>
        <Input label="Lokasi" placeholder="Cari tempat umum" ikon={<Search className="size-5" />} error="Grup publik hanya bisa memakai tempat umum" />
        <AreaTeks label="Patokan" defaultValue="Meja panjang dekat jendela, lantai 2." />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Suasana" defaultValue="Diskusi aktif" />
          <Input label="Co-host" placeholder="Pilih (opsional)" ikon={<User className="size-5" />} />
        </div>
      </Panel>
    </Layar>
  );
}

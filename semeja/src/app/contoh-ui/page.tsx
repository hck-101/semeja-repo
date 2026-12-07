// Halaman contoh untuk mengecek komponen UI terhadap prototipe; boleh dihapus sebelum demo
import { BookOpen } from "pixelarticons/react/BookOpen.js";
import { Calendar } from "pixelarticons/react/Calendar.js";
import { Chart } from "pixelarticons/react/Chart.js";
import { Clock } from "pixelarticons/react/Clock.js";
import { MapPin } from "pixelarticons/react/MapPin.js";
import {
  AreaTeks,
  BarBawah,
  HeaderLayar,
  Input,
  JudulBagian,
  JudulHalaman,
  Kartu,
  KartuBaris,
  KartuInfo,
  Layar,
  Lencana,
  Pilihan,
  Tombol,
} from "@/components/ui";

export default function ContohUi() {
  return (
    <Layar
      header={<HeaderLayar judul="Akun owner" kembali="/" />}
      bar={
        <BarBawah>
          <Tombol>Lanjut segmen</Tombol>
          <Tombol varian="teks">Lihat sebagai peserta</Tombol>
        </BarBawah>
      }
    >
      <JudulHalaman judul="Pimpin Meja" sub="Ngoding Santai · Web Starter Club" />

      <Kartu warna="mint" className="px-4 pt-6 pb-4">
        <Lencana>Segmen 1 dari 2</Lencana>
        <p className="mt-4 font-pixel text-[28px] leading-none">Diskusi CSS</p>
        <p className="mt-3 font-pixel text-[64px] leading-none">00:22:00</p>
        <p className="mt-3 text-xs">Mulai 15.00 · Rencana 20 menit</p>
      </Kartu>

      <KartuBaris ikon={<BookOpen className="size-6" />} warnaIkon="blue" judul="Berikutnya: Fokus mandiri" keterangan="Rencana 40 menit" />
      <KartuBaris ikon={<Chart className="size-6" />} warnaIkon="peach" judul="Leaderboard grup" keterangan="3 hadir · Waktu diperbarui selama sesi" href="/contoh-ui" />
      <KartuInfo ikon={<Clock className="size-5" />} judul="Waktu segmen dicatat otomatis">
        Review akhir membandingkan rundown dan durasi aktual.
      </KartuInfo>

      <JudulBagian judul="Form" aksi={<Tombol varian="teks" className="text-xs">+ Tambah segmen</Tombol>} />
      <Input label="Mapel" placeholder="Misal Bahasa Inggris" defaultValue="Ngoding Santai" />
      <Input label="Tanggal dan jam" defaultValue="Sab, 5 Des 2026 · 15.00 WIB" ikon={<Calendar className="size-5" />} />
      <Input label="Lokasi" placeholder="Pilih lokasi terdaftar" ikon={<MapPin className="size-5" />} error="Grup publik hanya bisa memakai tempat umum" />
      <Pilihan label="Aktivitas" defaultValue="diskusi" ikon={<BookOpen className="size-5" />}>
        <option value="diskusi">Diskusi terbuka</option>
        <option value="quiz">Quiz</option>
      </Pilihan>
      <AreaTeks label="Patokan" placeholder="Meja panjang dekat jendela, lt. 2" />
      <Tombol varian="kedua">Tombol kedua</Tombol>
      <Tombol varian="bahaya">Batalkan Meja</Tombol>
      <Tombol disabled>Tombol nonaktif</Tombol>
    </Layar>
  );
}

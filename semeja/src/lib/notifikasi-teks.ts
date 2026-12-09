import "server-only";
import type { DataNotifikasi } from "@/contracts/moderasi";

export type TeksNotifikasi = { judul: string; isi: string; tautan: string };

const formatTanggalWib = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

function tanggalWib(value: string): string {
  return formatTanggalWib.format(new Date(value));
}

export function teksNotifikasi(notifikasi: DataNotifikasi): TeksNotifikasi {
  switch (notifikasi.jenis) {
    case "meja_baru": {
      const { data } = notifikasi;
      return {
        judul: `${data.topik} dibuka`,
        isi: `${data.grupNama} · ${tanggalWib(data.mulaiRencana)}`,
        tautan: `/meja/${data.mejaId}`,
      };
    }
    case "meja_batal": {
      const { data } = notifikasi;
      if (data.otomatis) {
        return {
          judul: "Meja batal otomatis",
          isi: `${data.topik} · Tidak ada konfirmasi kehadiran selama 30 menit.`,
          tautan: `/meja/${data.mejaId}`,
        };
      }
      return {
        judul: "Meja dibatalkan oleh pemandu",
        isi: data.alasan ? `${data.topik} · ${data.alasan}` : `${data.topik} · ${data.grupNama}`,
        tautan: `/meja/${data.mejaId}`,
      };
    }
    case "permintaan_gabung":
      return {
        judul: "Permintaan anggota baru",
        isi: `@${notifikasi.data.pemohonUsername} ingin bergabung dengan ${notifikasi.data.grupNama}.`,
        tautan: `/grup/${notifikasi.data.grupId}`,
      };
    case "permintaan_diterima":
      return {
        judul: "Permintaan bergabung disetujui",
        isi: notifikasi.data.grupNama,
        tautan: `/grup/${notifikasi.data.grupId}`,
      };
    case "permintaan_ditolak":
      return {
        judul: "Permintaan bergabung ditolak",
        isi: `${notifikasi.data.grupNama} · Anda dapat mencari Grup lain di Peta.`,
        tautan: "/peta",
      };
    case "laporan_baru":
      return {
        judul: "Laporan baru di Grup",
        isi: `${notifikasi.data.grupNama} · Tinjau laporan anggota.`,
        tautan: `/grup?grup=${notifikasi.data.grupId}&panel=moderasi`,
      };
    case "laporan_ditangani":
      return {
        judul: "Laporan Anda sudah ditangani",
        isi: notifikasi.data.grupNama,
        tautan: `/grup/${notifikasi.data.grupId}`,
      };
    case "dibekukan":
      return {
        judul: "Anda dibekukan sementara",
        isi: `${notifikasi.data.grupNama} · sampai ${tanggalWib(notifikasi.data.sampai)}`,
        tautan: `/grup/${notifikasi.data.grupId}`,
      };
    default: {
      const jenisBelumDitangani: never = notifikasi;
      return jenisBelumDitangani;
    }
  }
}

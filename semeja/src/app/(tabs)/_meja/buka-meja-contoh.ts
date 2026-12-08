import type { ProfilRingkas } from "@/contracts/akun";
import type { GrupDetail, RakItemRingkas } from "@/contracts/grup";
import type { BuatMejaBody, MejaRingkas } from "@/contracts/meja";
import type { Tempat } from "@/contracts/tempat";
import { jadwalFormMeja, type SegmenDraft } from "./jadwal-meja";
import { bisaKelolaMeja } from "./jalankan-meja";
import { minatContoh, type MejaContoh, type MejaDetailPreview, type SegmenMejaPreview } from "./meja-contoh";

export function hariIniWib() {
  return jadwalFormMeja(new Date().toISOString()).tanggal;
}

export type RencanaMejaPreview = Omit<BuatMejaBody, "segmen" | "patokanFotoPath"> & {
  /** undefined = foto tidak diubah, null = foto dihapus, string = path foto baru di Storage */
  patokanFotoPath?: string | null;
  segmen: SegmenDraft[];
  cohost: ProfilRingkas | null;
  tempat: Tempat;
  materi: RakItemRingkas[];
  patokanFotoUrl: string | null;
};

function susunRencana(input: RencanaMejaPreview, sebelumnya: SegmenMejaPreview[] = []) {
  let selesai = Date.parse(input.mulaiRencana);
  const segmen: SegmenMejaPreview[] = input.segmen.map((item, index) => {
    const lama = sebelumnya.find(segmen => segmen.id === item.id);
    const dipertahankan = lama?.aktivitas === item.aktivitas ? lama : undefined;
    const mulaiRencana = new Date(selesai).toISOString();
    selesai += item.durasiRencanaMenit * 60_000;
    return {
      ...item, id: lama && !dipertahankan ? crypto.randomUUID() : item.id,
      urutan: index + 1, mulaiRencana,
      status: dipertahankan?.status ?? "menunggu",
      mulaiAt: null, selesaiAt: null, jedaDetik: 0, jumlahKonten: dipertahankan?.jumlahKonten ?? 0,
      sumberKonten: dipertahankan?.sumberKonten ?? null, indeksTampil: 0,
    };
  });
  return {
    segmen,
    ringkas: {
      mapel: input.mapel, topik: input.topik, mulaiRencana: input.mulaiRencana,
      selesaiRencana: new Date(selesai).toISOString(),
      lokasi: { tingkat: "persis" as const, tempat: input.tempat },
    },
    detail: {
      cohost: input.cohost, materi: input.materi, patokanTeks: input.patokanTeks ?? null,
      patokanFotoUrl: input.patokanFotoUrl, suasana: input.suasana ?? null, alasanBatal: null,
    },
    minat: minatContoh.find((item) => item.nama.toLocaleLowerCase("id-ID") === input.mapel.toLocaleLowerCase("id-ID"))?.id ?? "",
    hariIni: jadwalFormMeja(input.mulaiRencana).tanggal === hariIniWib(),
  };
}

export function buatMejaPratinjau(input: RencanaMejaPreview, grup: GrupDetail, host: ProfilRingkas): MejaContoh {
  const rencana = susunRencana(input);
  const terbitAt = new Date().toISOString();
  const { id, nama, visibilitas, fotoUrl, jumlahAnggota } = grup;
  const ringkas: MejaRingkas = {
    id: crypto.randomUUID(), grup: { id, nama, visibilitas },
    ...rencana.ringkas, status: "terjadwal", aktivitasSekarang: null,
    jumlahGabung: 1, jumlahHadir: 0, aktifTerakhirAt: null,
  };
  const detail: MejaDetailPreview = {
    ...ringkas, ...rencana.detail, host, segmen: rencana.segmen,
    saya: { isHost: true, isCohost: false, sudahGabung: true, checkinAt: null, pulangAt: null, mejaDetikSaatCheckin: null, durasiDetik: null },
    keanggotaan: grup.saya,
    jam: {
      status: "terjadwal", jamMulaiAt: null, istirahatSejak: null, totalIstirahatDetik: 0,
      selesaiAt: null, segmenAktifId: null, serverNow: terbitAt,
    },
    peserta: [{ profil: host, checkinAt: null, pulangAt: null }],
  };

  return {
    grup: { id, nama, visibilitas, fotoUrl, jumlahAnggota },
    minat: rencana.minat, ringkas, detail, terbitAt, hariIni: rencana.hariIni,
  };
}

export function ubahMejaPratinjau(meja: MejaContoh, input: RencanaMejaPreview): MejaContoh {
  if (meja.detail.status !== "terjadwal" || !bisaKelolaMeja(meja.detail)) return meja;
  const rencana = susunRencana(input, meja.detail.segmen);
  const ringkas = { ...meja.ringkas, ...rencana.ringkas };
  const idSegmen = new Set(rencana.segmen.map(item => item.id));
  const quiz = meja.quiz && Object.fromEntries(
    Object.entries(meja.quiz).filter(([id]) => idSegmen.has(id)),
  );
  const konten = meja.konten && Object.fromEntries(
    Object.entries(meja.konten).filter(([id]) => idSegmen.has(id)),
  );
  return {
    ...meja, ringkas, quiz, konten, minat: rencana.minat, hariIni: rencana.hariIni,
    detail: { ...meja.detail, ...ringkas, ...rencana.detail, segmen: rencana.segmen },
  };
}

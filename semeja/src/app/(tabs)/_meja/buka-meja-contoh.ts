import type { ProfilRingkas } from "@/contracts/akun";
import type { GrupDetail, RakItemRingkas } from "@/contracts/grup";
import type { BuatMejaBody, MejaDetail, MejaRingkas, Segmen } from "@/contracts/meja";
import type { Tempat } from "@/contracts/tempat";
import { type MejaContoh, minatContoh } from "./meja-contoh";

const tanggalWib = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" });

export function hariIniWib() {
  return tanggalWib.format(new Date());
}

export function buatMejaPratinjau(
  input: BuatMejaBody,
  grup: GrupDetail,
  host: ProfilRingkas,
  cohost: ProfilRingkas | null,
  tempat: Tempat,
  materi: RakItemRingkas[],
  patokanFotoUrl: string | null,
): MejaContoh {
  let selesai = Date.parse(input.mulaiRencana);
  const segmen: Segmen[] = input.segmen.map((item, index) => {
    const mulaiRencana = new Date(selesai).toISOString();
    selesai += item.durasiRencanaMenit * 60_000;
    return {
      ...item, id: crypto.randomUUID(), urutan: index + 1, mulaiRencana,
      status: "menunggu", mulaiAt: null, selesaiAt: null, jedaDetik: 0, jumlahKonten: 0,
    };
  });

  const terbitAt = new Date().toISOString();
  const { id, nama, visibilitas, fotoUrl, jumlahAnggota } = grup;
  const ringkas: MejaRingkas = {
    id: crypto.randomUUID(), grup: { id, nama, visibilitas },
    mapel: input.mapel, topik: input.topik, mulaiRencana: input.mulaiRencana,
    selesaiRencana: new Date(selesai).toISOString(), status: "terjadwal", aktivitasSekarang: null,
    jumlahGabung: 1, jumlahHadir: 0, aktifTerakhirAt: null, lokasi: { tingkat: "persis", tempat },
  };
  const detail: MejaDetail = {
    ...ringkas,
    host, cohost, materi, patokanTeks: input.patokanTeks ?? null, patokanFotoUrl, suasana: input.suasana ?? null, segmen,
    saya: { isHost: true, isCohost: false, sudahGabung: true, checkinAt: null, pulangAt: null, mejaDetikSaatCheckin: null },
    keanggotaan: grup.saya,
    jam: {
      status: "terjadwal", jamMulaiAt: null, istirahatSejak: null, totalIstirahatDetik: 0,
      selesaiAt: null, segmenAktifId: null, serverNow: terbitAt,
    },
    peserta: [{ profil: host, checkinAt: null, pulangAt: null }],
  };

  return {
    grup: { id, nama, visibilitas, fotoUrl, jumlahAnggota },
    minat: minatContoh.find((item) => item.nama.toLocaleLowerCase("id-ID") === input.mapel.toLocaleLowerCase("id-ID"))?.id ?? "",
    ringkas, detail, terbitAt,
    hariIni: tanggalWib.format(new Date(input.mulaiRencana)) === hariIniWib(),
  };
}

import { AKSI_SAH, detikMeja, detikPeserta, segmenBerikutnya, terapkanAksi } from "@/contracts/clock";
import type { AksiJamMeja } from "@/contracts/enums";
import type { MejaDetail } from "@/contracts/meja";
import type { SegmenDraft } from "./jadwal-meja";
import type { MejaContoh, MejaDetailPreview } from "./meja-contoh";

export function bisaKelolaMeja(meja: MejaDetail) {
  return meja.saya.isHost || meja.saya.isCohost;
}

export function mejaBerakhir(status: MejaDetail["status"]) {
  return status === "selesai" || status === "dibatalkan";
}

export function jumlahHadirPratinjau(meja: MejaContoh) {
  return meja.detail.jumlahHadir + Number(Boolean(meja.pesertaDemo?.checkinAt));
}

function simpanDetail(meja: MejaContoh, detail: MejaDetailPreview): MejaContoh {
  const { status, aktivitasSekarang, jumlahGabung, jumlahHadir, aktifTerakhirAt, selesaiRencana } = detail;
  return {
    ...meja, detail,
    ringkas: { ...meja.ringkas, status, aktivitasSekarang, jumlahGabung, jumlahHadir, aktifTerakhirAt, selesaiRencana },
  };
}

export function gabungMejaContoh(meja: MejaContoh, gabung: boolean) {
  const { detail } = meja;
  if (mejaBerakhir(detail.status) || detail.lokasi.tingkat === "area" || detail.saya.checkinAt || detail.saya.sudahGabung === gabung) return meja;
  return simpanDetail(meja, {
    ...detail,
    jumlahGabung: detail.jumlahGabung + (gabung ? 1 : -1),
    saya: { ...detail.saya, sudahGabung: gabung },
  });
}

export function checkinMejaContoh(meja: MejaContoh, now: Date) {
  const { detail } = meja;
  if ((!meja.hariIni && detail.status === "terjadwal") || mejaBerakhir(detail.status) || !detail.saya.sudahGabung || detail.saya.checkinAt || detail.lokasi.tingkat === "area") return meja;

  // Jam fixture mengikuti selisih waktu saat demo dibuat, lalu berjalan sesuai jam browser.
  const selisih = now.getTime() - Date.parse(detail.jam.serverNow);
  const geser = (value: string | null) => value ? new Date(Date.parse(value) + selisih).toISOString() : null;
  const jam = detail.jam.jamMulaiAt && !bisaKelolaMeja(detail) ? {
    ...detail.jam, serverNow: now.toISOString(),
    jamMulaiAt: geser(detail.jam.jamMulaiAt), istirahatSejak: geser(detail.jam.istirahatSejak),
  } : detail.jam;
  const segmen = jam === detail.jam ? detail.segmen : detail.segmen.map((item) => ({
    ...item, mulaiAt: geser(item.mulaiAt), selesaiAt: geser(item.selesaiAt),
  }));

  return simpanDetail(meja, {
    ...detail, jam, segmen, jumlahHadir: detail.jumlahHadir + 1,
    saya: { ...detail.saya, checkinAt: now.toISOString(), mejaDetikSaatCheckin: detikMeja(jam, now) },
  });
}

export function ubahJamContoh(meja: MejaContoh, aksi: AksiJamMeja, now: Date, catatanHost?: string) {
  const { detail } = meja;
  if (!bisaKelolaMeja(detail) || !AKSI_SAH[detail.status].includes(aksi)) return meja;
  if (aksi === "mulai" && !segmenBerikutnya(detail.segmen, null)) return meja;

  const hasil = terapkanAksi(detail.jam, detail.segmen, aksi, now);
  const segmen = detail.segmen.map((item, index) => ({ ...item, ...hasil.segmen[index] }));
  const aktif = segmen.find((item) => item.id === hasil.jam.segmenAktifId);
  const mulaiHadir = aksi === "mulai" && !detail.saya.checkinAt;
  const selesaiHadir = hasil.jam.status === "selesai" && detail.saya.checkinAt && !detail.saya.pulangAt;
  const durasiSaya = selesaiHadir ? detikPeserta(hasil.jam, detail.saya.mejaDetikSaatCheckin ?? 0, null, now) : meja.durasiSaya;
  const saya = mulaiHadir
    ? { ...detail.saya, sudahGabung: true, checkinAt: now.toISOString(), mejaDetikSaatCheckin: 0 }
    : selesaiHadir ? { ...detail.saya, pulangAt: now.toISOString(), durasiDetik: durasiSaya ?? null } : detail.saya;

  return simpanDetail({ ...meja, durasiSaya, catatanHost: catatanHost ?? meja.catatanHost }, {
    ...detail, segmen,
    saya,
    jumlahGabung: detail.jumlahGabung + Number(mulaiHadir && !detail.saya.sudahGabung),
    jumlahHadir: detail.jumlahHadir + Number(mulaiHadir),
    jam: { ...hasil.jam, serverNow: now.toISOString() },
    status: hasil.jam.status,
    aktivitasSekarang: aktif?.aktivitas ?? null,
    aktifTerakhirAt: now.toISOString(),
  });
}

export function lewatiSegmenContoh(meja: MejaContoh, id: string) {
  const { detail } = meja;
  if (!bisaKelolaMeja(detail) || mejaBerakhir(detail.status)) return meja;
  const menunggu = detail.segmen.filter((item) => item.status === "menunggu");
  if (detail.status === "terjadwal" && menunggu.length <= 1) return meja;

  return simpanDetail(meja, {
    ...detail,
    segmen: detail.segmen.map((item) => item.id === id && item.status === "menunggu" ? { ...item, status: "dilewati" } : item),
  });
}

export function tambahSegmenContoh(meja: MejaContoh, input: Omit<SegmenDraft, "id">, id: string) {
  const { detail } = meja;
  if (!bisaKelolaMeja(detail) || mejaBerakhir(detail.status)) return meja;

  return simpanDetail(meja, {
    ...detail,
    selesaiRencana: new Date(Date.parse(detail.selesaiRencana) + input.durasiRencanaMenit * 60_000).toISOString(),
    segmen: [...detail.segmen, {
      ...input, id, urutan: (detail.segmen.at(-1)?.urutan ?? 0) + 1,
      mulaiRencana: detail.selesaiRencana, status: "menunggu", mulaiAt: null,
      selesaiAt: null, jedaDetik: 0, jumlahKonten: 0, sumberKonten: null, indeksTampil: 0,
    }],
  });
}

export function batalkanMejaContoh(meja: MejaContoh, alasan: string, now: Date, notifikasiBatalId: string) {
  const { detail } = meja;
  if (!detail.saya.isHost || detail.status !== "terjadwal") return meja;
  return batalkanMejaOlehOwnerContoh(meja, alasan, now, notifikasiBatalId);
}

export function batalkanMejaOlehOwnerContoh(meja: MejaContoh, alasan: string, now: Date, notifikasiBatalId: string) {
  const { detail } = meja;
  if (mejaBerakhir(detail.status)) return meja;
  const hasil = detail.status === "terjadwal" ? null : terapkanAksi(detail.jam, detail.segmen, "selesai", now);
  const segmen = hasil ? detail.segmen.map((item, index) => ({ ...item, ...hasil.segmen[index] })) : detail.segmen;
  return simpanDetail({ ...meja, alasanBatal: alasan, notifikasiBatalId }, {
    ...detail, segmen, status: "dibatalkan", aktivitasSekarang: null,
    jam: { ...detail.jam, ...hasil?.jam, status: "dibatalkan", selesaiAt: now.toISOString() },
  });
}

export function keluarkanPesertaTerjadwal(meja: MejaContoh, profilId: string) {
  const { detail } = meja;
  if (detail.status !== "terjadwal" || !detail.peserta?.some(item => item.profil.id === profilId)) return meja;
  return simpanDetail(meja, {
    ...detail,
    peserta: detail.peserta.filter(item => item.profil.id !== profilId),
    jumlahGabung: Math.max(0, detail.jumlahGabung - 1),
  });
}

export function masukPesertaDemo(meja: MejaContoh, now: Date): MejaContoh {
  if (!bisaKelolaMeja(meja.detail) || mejaBerakhir(meja.detail.status) || meja.pesertaDemo) return meja;
  return {
    ...meja,
    pesertaDemo: { checkinAt: now.toISOString(), mejaDetikSaatCheckin: detikMeja(meja.detail.jam, now) },
  };
}

export function pulangDuluanContoh(meja: MejaContoh, demo: boolean, now: Date): MejaContoh {
  const { detail } = meja;
  const peserta = demo ? meja.pesertaDemo : detail.saya;
  if (!peserta?.checkinAt || peserta.pulangAt || !detail.jam.jamMulaiAt || mejaBerakhir(detail.status)) return meja;

  const durasi = detikPeserta(detail.jam, peserta.mejaDetikSaatCheckin ?? 0, null, now);
  if (demo && meja.pesertaDemo) {
    return { ...meja, pesertaDemo: { ...meja.pesertaDemo, pulangAt: now.toISOString(), durasi } };
  }
  return simpanDetail({ ...meja, durasiSaya: durasi }, {
    ...detail, saya: { ...detail.saya, pulangAt: now.toISOString(), durasiDetik: durasi },
  });
}

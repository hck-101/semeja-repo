import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import type { StatusJam } from "@/contracts/clock";
import type { AktivitasRundown } from "@/contracts/enums";
import {
  adalahChallenge,
  type BuatMejaBody,
  type JamMeja,
  type MejaDetail,
  type SayaDiMeja,
  type Segmen,
  type SegmenRencana,
  type UbahMejaBody,
} from "@/contracts/meja";
import type { LokasiMeja } from "@/contracts/tempat";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { ambilGrupDasar, ambilKeanggotaanSaya, kirimNotifikasiGrup, pastikanId } from "./grup";
import { ambilKeanggotaan, sedangDibekukan } from "./izin-grup";
import { requireHost } from "./izin-meja";
import { cekPathPatokan, hapusFotoPatokan, urlFotoPatokan } from "./patokan-meja";
import { salingTerblokir } from "./profil";
import { cekMateriRak, daftarMateriMeja, gantiMateriMeja } from "./rak";

const iso = (d: Date | null) => (d ? d.toISOString() : null);
const gagalIsian = (field: string, pesan: string) => new HttpError("VALIDATION_FAILED", pesan, { [field]: pesan });

// ---------- Buka Meja ----------

// Membuat Meja + segmen dalam satu transaksi; izin buka Meja sudah dicek route (wajibBolehBukaMeja)
export async function buatMeja(grupId: string, hostId: string, body: BuatMejaBody): Promise<string> {
  const mulai = cekMulai(body.mulaiRencana);
  await cekMateriRak(grupId, body.materiRakIds);
  cekPathPatokan(body.patokanFotoPath, grupId, hostId);
  await cekTempat(grupId, body.tempatId);
  if (body.cohostId) await cekCohost(grupId, hostId, body.cohostId);

  return sequelize.transaction(async (transaction) => {
    const meja = await Meja.create(
      {
        grup_id: grupId,
        host_id: hostId,
        cohost_id: body.cohostId ?? null,
        tempat_id: body.tempatId,
        mapel: body.mapel,
        topik: body.topik,
        mulai_rencana: mulai,
        selesai_rencana: tambahMenit(mulai, totalMenit(body.segmen)),
        patokan_teks: body.patokanTeks ?? null,
        patokan_foto_path: body.patokanFotoPath ?? null,
        suasana: body.suasana ?? null,
      },
      { transaction },
    );
    await MejaSegmen.bulkCreate(
      body.segmen.map((s, i) => ({ meja_id: meja.id, aktivitas: s.aktivitas, ...isiSegmen(s, i) })),
      { transaction },
    );
    await MejaPeserta.create({ meja_id: meja.id, profile_id: hostId }, { transaction });
    // Materi Meja dari Rak (US-25); id sudah dicek cekMateriRak di atas
    await gantiMateriMeja(meja.id, body.materiRakIds, transaction);
    await kabariMejaBaru(meja, transaction);
    return meja.id;
  });
}

// US-19: semua anggota Grup dikabari Meja baru. Host tidak ikut dikirimi, begitu juga anggota yang saling memblokir
// dengannya (aktorId). Lewat savepoint kirimNotifikasiGrup, jadi Meja tetap tersimpan walau notifikasi gagal.
async function kabariMejaBaru(meja: Meja, transaction: Transaction) {
  const anggota = await sequelize.query<{ profile_id: string; grup_nama: string }>(
    `select ga.profile_id, g.nama as grup_nama
     from grup_anggota ga
     join grup g on g.id = ga.grup_id
     where ga.grup_id = $1`,
    { bind: [meja.grup_id], type: QueryTypes.SELECT, transaction },
  );
  if (anggota.length === 0) return;

  await kirimNotifikasiGrup(
    {
      penerimaIds: anggota.map((a) => a.profile_id),
      aktorId: meja.host_id,
      notifikasi: {
        jenis: "meja_baru",
        data: { mejaId: meja.id, grupNama: anggota[0].grup_nama, topik: meja.topik, mulaiRencana: meja.mulai_rencana.toISOString() },
      },
    },
    transaction,
  );
}

// ---------- Ubah Meja ----------

// Hanya Host/co-host dan hanya saat terjadwal; field yang tidak dikirim tidak berubah
export async function ubahMeja(mejaId: string, userId: string, body: UbahMejaBody): Promise<void> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const awal = await Meja.findByPk(mejaId);
  if (!awal) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  requireHost(awal, userId);
  // Cek yang butuh query dilakukan di luar transaksi supaya pool koneksi (maks. 3) tidak habis
  if (body.mulaiRencana) cekMulai(body.mulaiRencana);
 if (body.materiRakIds) await cekMateriRak(awal.grup_id, body.materiRakIds);
  if (body.patokanFotoPath !== awal.patokan_foto_path) cekPathPatokan(body.patokanFotoPath, awal.grup_id, userId);
  if (body.tempatId) await cekTempat(awal.grup_id, body.tempatId);
  if (body.cohostId) await cekCohost(awal.grup_id, awal.host_id, body.cohostId);

  await sequelize.transaction(async (transaction) => {
    // Kunci baris Meja supaya tidak bentrok dengan Host/co-host yang menekan Mulai di saat yang sama
    const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
    requireHost(meja, userId);
    if (meja.status !== "terjadwal") throw new HttpError("MEJA_NOT_EDITABLE", "Meja hanya dapat diubah sebelum dimulai");
    const mulai = body.mulaiRencana ? new Date(body.mulaiRencana) : meja.mulai_rencana;

    const lama = await MejaSegmen.findAll({ where: { meja_id: meja.id }, order: [["urutan", "ASC"]], transaction });
    if (body.segmen) await gantiSegmen(meja.id, lama, body.segmen, transaction);
    // materiRakIds mengganti seluruh daftar materi; tidak dikirim = tidak berubah
    if (body.materiRakIds) await gantiMateriMeja(meja.id, body.materiRakIds, transaction);
    const menit = body.segmen ? totalMenit(body.segmen) : lama.reduce((n, s) => n + s.durasi_rencana_menit, 0);

    await meja.update(
      {
        ...(body.mapel !== undefined && { mapel: body.mapel }),
        ...(body.topik !== undefined && { topik: body.topik }),
        ...(body.tempatId !== undefined && { tempat_id: body.tempatId }),
        ...(body.patokanTeks !== undefined && { patokan_teks: body.patokanTeks }),
        ...(body.patokanFotoPath !== undefined && { patokan_foto_path: body.patokanFotoPath }),
        ...(body.suasana !== undefined && { suasana: body.suasana }),
        ...(body.cohostId !== undefined && { cohost_id: body.cohostId }),
        mulai_rencana: mulai,
        selesai_rencana: tambahMenit(mulai, menit),
      },
      { transaction },
    );
  });
  if (body.patokanFotoPath !== undefined && awal.patokan_foto_path && awal.patokan_foto_path !== body.patokanFotoPath) await hapusFotoPatokan(awal.patokan_foto_path);
}

// Segmen lama dengan aktivitas sama dipakai ulang (berurutan) supaya konten Challenge yang sudah disiapkan tidak ikut terhapus
async function gantiSegmen(mejaId: string, lama: MejaSegmen[], baru: SegmenRencana[], transaction: Transaction) {
  const sisa = [...lama];
  const pasangan = baru.map((s) => {
    const i = sisa.findIndex((l) => l.aktivitas === s.aktivitas);
    return i >= 0 ? sisa.splice(i, 1)[0] : null;
  });
  if (sisa.length > 0) await MejaSegmen.destroy({ where: { id: sisa.map((s) => s.id) }, transaction });
  // Geser urutan lama dulu supaya penomoran ulang tidak bentrok dengan unique (meja_id, urutan)
  await MejaSegmen.update({ urutan: sequelize.literal("urutan + 1000") }, { where: { meja_id: mejaId }, transaction });
  for (const [i, s] of baru.entries()) {
    const l = pasangan[i];
    if (l) await MejaSegmen.update(isiSegmen(s, i), { where: { id: l.id }, transaction });
    else await MejaSegmen.create({ meja_id: mejaId, aktivitas: s.aktivitas, ...isiSegmen(s, i) }, { transaction });
  }
}

// ---------- Cek bersama buat & ubah ----------

const totalMenit = (segmen: SegmenRencana[]) => segmen.reduce((n, s) => n + s.durasiRencanaMenit, 0);
export const tambahMenit = (d: Date, menit: number) => new Date(d.getTime() + menit * 60_000);

// Kolom segmen dari rencana Host; topik hanya disimpan untuk Challenge
export const isiSegmen = (s: SegmenRencana, i: number) => ({
  urutan: i + 1,
  durasi_rencana_menit: s.durasiRencanaMenit,
  catatan: s.catatan,
  topik: adalahChallenge(s.aktivitas) ? s.topik : null,
});

function cekMulai(mulaiRencana: string): Date {
  const mulai = new Date(mulaiRencana);
  if (mulai.getTime() <= Date.now()) throw gagalIsian("mulaiRencana", "Jam mulai harus setelah waktu sekarang");
  return mulai;
}

// Tempat harus ada; Grup publik hanya boleh tempat umum (ADR-0005)
async function cekTempat(grupId: string, tempatId: string) {
  const [grup, baris] = await Promise.all([
    ambilGrupDasar(grupId),
    sequelize.query<{ is_publik: boolean }>("select is_publik from tempat where id = $1", { bind: [tempatId], type: QueryTypes.SELECT }),
  ]);
  if (!baris[0]) throw new HttpError("PLACE_NOT_FOUND", "Tempat tidak ditemukan");
  if (grup.visibilitas === "publik" && !baris[0].is_publik) {
    throw new HttpError("PLACE_NOT_PUBLIC", "Grup publik hanya dapat menggunakan tempat umum");
  }
}

// Co-host harus anggota Grup yang sama, bukan Host sendiri, dan tidak sedang dibekukan (ADR-0012)
async function cekCohost(grupId: string, hostId: string, cohostId: string) {
  if (cohostId === hostId) throw gagalIsian("cohostId", "Pemandu tidak dapat menjadi pendamping pada Meja yang sama");
  const anggota = await ambilKeanggotaan(grupId, cohostId);
  if (!anggota) throw gagalIsian("cohostId", "Pendamping pemandu harus menjadi anggota grup ini");
  if (sedangDibekukan(anggota)) throw gagalIsian("cohostId", "Anggota ini sedang dibekukan di Grup ini");
}

// ---------- Detail Meja ----------

type BarisKonteks = {
  grup_nama: string;
  visibilitas: "publik" | "privat";
  place_id: string;
  nama: string;
  alamat: string;
  tipe_utama: string | null;
  is_publik: boolean;
  kecamatan: string;
  lat: number;
  lng: number;
  pusat_lat: number;
  pusat_lng: number;
};

// Bentuk MejaDetail untuk pengguna ini: lokasi, patokan, dan nama peserta disaring sesuai haknya (ADR-0005)
export async function ambilMejaDetail(
  mejaId: string,
  userId: string,
  { cekBlokir = false }: { cekBlokir?: boolean } = {},
): Promise<MejaDetail> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const meja = await Meja.findByPk(mejaId, {
    include: [
      { association: "host" },
      { association: "cohost" },
      { association: "segmen" },
      { association: "peserta", include: [{ association: "profil" }] },
    ],
    order: [[{ model: MejaSegmen, as: "segmen" }, "urutan", "ASC"]],
  });
  if (!meja || !meja.host) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  if (cekBlokir) {
    const terblokir = await salingTerblokir(userId, meja.host_id)
      || (meja.cohost_id && await salingTerblokir(userId, meja.cohost_id));
    if (terblokir) throw new HttpError("BLOCKED", "Meja tidak ditemukan");
  }

  const segmenBaris = meja.segmen ?? [];
  const peserta = meja.peserta ?? [];
  const [konteks, keanggotaan, jumlahKonten] = await Promise.all([
    ambilKonteks(meja.grup_id, meja.tempat_id),
    ambilKeanggotaanSaya(meja.grup_id, userId),
    hitungKonten(segmenBaris.map((s) => s.id)),
  ]);

  const saya = peserta.find((p) => p.profile_id === userId);
  const isHost = meja.host_id === userId;
  const isCohost = meja.cohost_id === userId;
  const persis = konteks.visibilitas === "publik" || keanggotaan.isAnggota;
  const segmen = keDaftarSegmen(segmenBaris, meja.mulai_rencana, jumlahKonten);
  const patokanFotoUrl = persis ? await urlFotoPatokan(meja.patokan_foto_path) : null;
  const mulaiTerakhir = Math.max(meja.jam_mulai_at?.getTime() ?? 0, ...segmenBaris.map((s) => s.mulai_at?.getTime() ?? 0));

  return {
    id: meja.id,
    grup: { id: meja.grup_id, nama: konteks.grup_nama, visibilitas: konteks.visibilitas },
    mapel: meja.mapel,
    topik: meja.topik,
    mulaiRencana: meja.mulai_rencana.toISOString(),
    selesaiRencana: meja.selesai_rencana.toISOString(),
    status: meja.status,
    aktivitasSekarang: segmen.find((s) => s.id === meja.segmen_aktif_id)?.aktivitas ?? null,
    jumlahGabung: peserta.length,
    jumlahHadir: peserta.filter((p) => p.checkin_at).length,
    aktifTerakhirAt: mulaiTerakhir > 0 ? new Date(mulaiTerakhir).toISOString() : null,
    lokasi: keLokasi(meja.tempat_id, konteks, persis),
    host: keProfil(meja.host),
    cohost: meja.cohost ? keProfil(meja.cohost) : null,
    patokanTeks: persis ? meja.patokan_teks : null,
    patokanFotoUrl,
    suasana: meja.suasana,
    alasanBatal: meja.alasan_batal,
    segmen,
    // Kontrak: materi hanya untuk anggota Grup; selain itu []
    materi: keanggotaan.isAnggota ? await daftarMateriMeja(meja.id) : [],
    jam: keJam(meja),
    saya: keSaya(meja, saya ?? null, userId),
    keanggotaan,
    peserta:
      saya || isHost || isCohost
        ? peserta
            .filter((p) => p.profil)
            .map((p) => ({ profil: keProfil(p.profil!), checkinAt: iso(p.checkin_at), pulangAt: iso(p.pulang_at) }))
        : null,
  };
}

async function ambilKonteks(grupId: string, tempatId: string): Promise<BarisKonteks> {
  const baris = await sequelize.query<BarisKonteks>(
    `select g.nama as grup_nama, g.visibilitas,
            t.external_place_id as place_id, t.nama, t.alamat, t.tipe_utama, t.is_publik, t.kecamatan,
            extensions.st_y(t.lokasi::extensions.geometry) as lat,
            extensions.st_x(t.lokasi::extensions.geometry) as lng,
            extensions.st_y(t.kecamatan_pusat::extensions.geometry) as pusat_lat,
            extensions.st_x(t.kecamatan_pusat::extensions.geometry) as pusat_lng
       from grup g, tempat t
      where g.id = $1 and t.id = $2`,
    { bind: [grupId, tempatId], type: QueryTypes.SELECT },
  );
  if (!baris[0]) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  return baris[0];
}

function keLokasi(tempatId: string, k: BarisKonteks, persis: boolean): LokasiMeja {
  if (!persis) {
    return { tingkat: "area", area: { kecamatan: k.kecamatan, label: `Area ${k.kecamatan}`, pusat: { lat: k.pusat_lat, lng: k.pusat_lng } } };
  }
  return {
    tingkat: "persis",
    tempat: {
      id: tempatId,
      placeId: k.place_id,
      nama: k.nama,
      alamat: k.alamat,
      lokasi: { lat: k.lat, lng: k.lng },
      tipeUtama: k.tipe_utama,
      isPublik: k.is_publik,
      kecamatan: k.kecamatan,
    },
  };
}

export const keProfil = (p: { id: string; username: string; nama: string }) => ({ id: p.id, username: p.username, nama: p.nama });

// Keadaan jam Meja + jam server, dipakai klien untuk menghitung detik berjalan (clock.ts)
export function keJam(meja: Meja): JamMeja {
  return {
    status: meja.status,
    jamMulaiAt: iso(meja.jam_mulai_at),
    istirahatSejak: iso(meja.istirahat_sejak),
    totalIstirahatDetik: meja.total_istirahat_detik,
    selesaiAt: iso(meja.selesai_at),
    segmenAktifId: meja.segmen_aktif_id,
    serverNow: new Date().toISOString(),
  };
}

export function keSaya(meja: Meja, peserta: MejaPeserta | null, userId: string): SayaDiMeja {
  return {
    isHost: meja.host_id === userId,
    isCohost: meja.cohost_id === userId,
    sudahGabung: Boolean(peserta),
    checkinAt: iso(peserta?.checkin_at ?? null),
    pulangAt: iso(peserta?.pulang_at ?? null),
    mejaDetikSaatCheckin: peserta?.meja_detik_saat_checkin ?? null,
    durasiDetik: peserta?.durasi_detik ?? null,
  };
}

// Bentuk StatusJam untuk rumus clock.ts (tanpa serverNow)
export const keStatusJam = (meja: Meja): StatusJam => ({
  status: meja.status,
  jamMulaiAt: iso(meja.jam_mulai_at),
  istirahatSejak: iso(meja.istirahat_sejak),
  totalIstirahatDetik: meja.total_istirahat_detik,
  selesaiAt: iso(meja.selesai_at),
  segmenAktifId: meja.segmen_aktif_id,
});

// Jam mulai rencana tiap segmen = mulai Meja + total durasi segmen sebelumnya
export function keDaftarSegmen(baris: MejaSegmen[], mulaiRencana: Date, jumlahKonten: Map<string, number>): Segmen[] {
  const mulai = baris.map((_, i) => baris.slice(0, i).reduce((n, s) => n + s.durasi_rencana_menit, 0));
  return baris.map((s, i) => ({
    id: s.id,
    urutan: s.urutan,
    aktivitas: s.aktivitas,
    catatan: s.catatan,
    durasiRencanaMenit: s.durasi_rencana_menit,
    mulaiRencana: new Date(mulaiRencana.getTime() + mulai[i] * 60_000).toISOString(),
    status: s.status,
    mulaiAt: iso(s.mulai_at),
    selesaiAt: iso(s.selesai_at),
    jedaDetik: s.jeda_detik,
    topik: s.topik,
    jumlahKonten: jumlahKonten.get(s.id) ?? 0,
    sumberKonten: s.sumber_konten,
    indeksTampil: s.indeks_tampil,
  }));
}

const TABEL_KONTEN: Record<Exclude<AktivitasRundown, "belajar_mandiri" | "istirahat">, string> = {
  flashcard: "flashcards",
  quiz: "quiz_soal",
  presentasi: "presentasi_slide",
  bedah_soal: "bedah_soal_item",
  diskusi: "diskusi_pemantik",
};

// Jumlah item konten per segmen; tabel konten dibuat bertahap oleh Dev 1/4/5, jadi hanya yang sudah ada yang dihitung
export async function hitungKonten(segmenIds: string[]): Promise<Map<string, number>> {
  if (segmenIds.length === 0) return new Map();
  const ada = await sequelize.query<{ nama: string }>(
    "select tablename as nama from pg_tables where schemaname = 'public' and tablename = any($1)",
    { bind: [Object.values(TABEL_KONTEN)], type: QueryTypes.SELECT },
  );
  if (ada.length === 0) return new Map();
  const baris = await sequelize.query<{ segmen_id: string; n: number }>(
    ada.map((t) => `select segmen_id, count(*)::int as n from ${t.nama} where segmen_id = any($1) group by segmen_id`).join(" union all "),
    { bind: [segmenIds], type: QueryTypes.SELECT },
  );
  return new Map(baris.map((b) => [b.segmen_id, b.n]));
}

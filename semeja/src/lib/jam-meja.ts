import "server-only";
import { Op, type Transaction } from "sequelize";
import { detikPeserta, terapkanAksi, type SegmenJam, type StatusJam } from "@/contracts/clock";
import type { AksiJamMeja } from "@/contracts/enums";
import type { JamRespons, LewatiSegmenRespons, SegmenRencana } from "@/contracts/meja";
import { Meja, MejaPeserta, MejaSegmen } from "@/models/meja";
import { StudySession } from "@/models/study-session";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { pastikanId } from "./grup";
import { requireHost, requireMejaTerbuka } from "./izin-meja";
import { hitungKonten, isiSegmen, keDaftarSegmen, keJam, tambahMenit } from "./meja";
import { siarkanKeMeja } from "./realtime";

const MAKS_SEGMEN = 20;
const MAKS_MENIT = 12 * 60;
const iso = (d: Date | null) => (d ? d.toISOString() : null);
const tgl = (s: string | null) => (s ? new Date(s) : null);

// ---------- Aksi jam Host (ADR-0004, ADR-0010) ----------

// Transisi dihitung terapkanAksi() di clock.ts, server hanya menyimpan hasilnya lalu menyiarkan event `jam`
export async function ubahJam(mejaId: string, userId: string, aksi: AksiJamMeja): Promise<JamRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const now = new Date();
  const { meja, baris } = await sequelize.transaction(async (transaction) => {
    const meja = await kunciMejaHost(mejaId, userId, transaction);
    const baris = await ambilSegmen(meja.id, transaction);
    const hasil = hitungAksi(keStatusJam(meja), baris.map(keSegmenJam), aksi, now);
    await simpanSegmen(baris, hasil.segmen, transaction);
    await meja.update(
      {
        status: hasil.jam.status,
        jam_mulai_at: tgl(hasil.jam.jamMulaiAt),
        istirahat_sejak: tgl(hasil.jam.istirahatSejak),
        total_istirahat_detik: hasil.jam.totalIstirahatDetik,
        selesai_at: tgl(hasil.jam.selesaiAt),
        segmen_aktif_id: hasil.jam.segmenAktifId,
      },
      { transaction },
    );
    if (hasil.jam.status === "selesai") await catatWaktuPeserta(meja, hasil.jam, now, transaction);
    return { meja, baris };
  });

  const respons = { jam: keJam(meja), segmen: await keSegmen(meja, baris) };
  await siarkanKeMeja(meja.id, { tipe: "jam", ...respons });
  return respons;
}

function hitungAksi(jam: StatusJam, segmen: SegmenJam[], aksi: AksiJamMeja, now: Date) {
  try {
    return terapkanAksi(jam, segmen, aksi, now);
  } catch (e) {
    if (e instanceof Error && e.message === "INVALID_CLOCK_TRANSITION") {
      throw new HttpError("INVALID_CLOCK_TRANSITION", `Aksi "${aksi}" tidak bisa dilakukan saat Meja ${jam.status}`);
    }
    throw e;
  }
}

// Segmen yang ditutup disimpan lebih dulu supaya unique "satu segmen berjalan" tidak bentrok
async function simpanSegmen(baris: MejaSegmen[], hasil: SegmenJam[], transaction: Transaction) {
  const urut = [...hasil].sort((a, b) => Number(a.status === "berjalan") - Number(b.status === "berjalan"));
  for (const h of urut) {
    const s = baris.find((b) => b.id === h.id)!;
    s.set({ status: h.status, mulai_at: tgl(h.mulaiAt), selesai_at: tgl(h.selesaiAt), jeda_detik: h.jedaDetik });
    if (s.changed()) await s.save({ transaction });
  }
}

// Meja selesai: peserta yang hadir dan belum pulang ikut pulang sekarang, durasinya dicatat + baris study_sessions untuk statistik (Dev 1)
async function catatWaktuPeserta(meja: Meja, jam: StatusJam, now: Date, transaction: Transaction) {
  const peserta = await MejaPeserta.findAll({
    where: { meja_id: meja.id, checkin_at: { [Op.ne]: null }, pulang_at: null },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  for (const p of peserta) {
    const durasi = detikPeserta(jam, p.meja_detik_saat_checkin ?? 0, null, now);
    await p.update({ pulang_at: now, durasi_detik: durasi }, { transaction });
    await StudySession.create(
      { profile_id: p.profile_id, sumber: "meja", meja_id: meja.id, topic_id: null, mode: null, durasi_rencana_menit: null, mulai_at: p.checkin_at!, selesai_at: now, durasi_detik: durasi },
      { transaction },
    );
  }
}

// ---------- Tambah & lewati segmen ----------

// Satu segmen di akhir rundown; boleh sebelum maupun saat Meja berjalan, jam selesai rencana ikut mundur
export async function tambahSegmen(mejaId: string, userId: string, body: SegmenRencana): Promise<LewatiSegmenRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const { meja, baris } = await sequelize.transaction(async (transaction) => {
    const meja = await kunciMejaHost(mejaId, userId, transaction);
    requireMejaTerbuka(meja);
    const baris = await ambilSegmen(meja.id, transaction);
    if (baris.length >= MAKS_SEGMEN) throw new HttpError("VALIDATION_FAILED", "Rundown maksimal 20 segmen", { segmen: "Rundown maksimal 20 segmen" });
    const menit = (meja.selesai_rencana.getTime() - meja.mulai_rencana.getTime()) / 60_000 + body.durasiRencanaMenit;
    if (menit > MAKS_MENIT) throw new HttpError("INVALID_TIME_RANGE", "Total durasi rundown maksimal 12 jam");
    const urutanAkhir = Math.max(0, ...baris.map((s) => s.urutan));
    const baru = await MejaSegmen.create({ meja_id: meja.id, aktivitas: body.aktivitas, ...isiSegmen(body, urutanAkhir) }, { transaction });
    await meja.update({ selesai_rencana: tambahMenit(meja.selesai_rencana, body.durasiRencanaMenit) }, { transaction });
    return { meja, baris: [...baris, baru] };
  });
  return siarkanSegmen(meja, baris);
}

// Hanya segmen yang belum dimulai; sebelum Meja mulai minimal satu segmen harus tersisa
export async function lewatiSegmen(mejaId: string, segmenId: string, userId: string): Promise<LewatiSegmenRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  pastikanId(segmenId, "Segmen tidak ditemukan");
  const { meja, baris } = await sequelize.transaction(async (transaction) => {
    const meja = await kunciMejaHost(mejaId, userId, transaction);
    requireMejaTerbuka(meja);
    const baris = await ambilSegmen(meja.id, transaction);
    const segmen = baris.find((s) => s.id === segmenId);
    if (!segmen) throw new HttpError("NOT_FOUND", "Segmen tidak ditemukan");
    if (segmen.status !== "menunggu") throw new HttpError("INVALID_CLOCK_TRANSITION", "Hanya segmen yang belum dimulai yang bisa dilewati");
    if (meja.status === "terjadwal" && baris.filter((s) => s.status === "menunggu").length <= 1) {
      throw new HttpError("INVALID_CLOCK_TRANSITION", "Sisakan minimal satu segmen sebelum Meja dimulai");
    }
    await segmen.update({ status: "dilewati" }, { transaction });
    return { meja, baris };
  });
  return siarkanSegmen(meja, baris);
}

async function siarkanSegmen(meja: Meja, baris: MejaSegmen[]): Promise<LewatiSegmenRespons> {
  const respons = { segmen: await keSegmen(meja, baris) };
  await siarkanKeMeja(meja.id, { tipe: "segmen", ...respons });
  return respons;
}

// ---------- Bersama ----------

// Kunci baris Meja supaya aksi Host, gabung, dan check-in yang bersamaan berjalan bergantian
async function kunciMejaHost(mejaId: string, userId: string, transaction: Transaction): Promise<Meja> {
  const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.UPDATE });
  if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  requireHost(meja, userId);
  return meja;
}

const ambilSegmen = (mejaId: string, transaction: Transaction) =>
  MejaSegmen.findAll({ where: { meja_id: mejaId }, order: [["urutan", "ASC"]], transaction });

const keSegmen = async (meja: Meja, baris: MejaSegmen[]) => keDaftarSegmen(baris, meja.mulai_rencana, await hitungKonten(baris.map((s) => s.id)));

const keStatusJam = (meja: Meja): StatusJam => ({
  status: meja.status,
  jamMulaiAt: iso(meja.jam_mulai_at),
  istirahatSejak: iso(meja.istirahat_sejak),
  totalIstirahatDetik: meja.total_istirahat_detik,
  selesaiAt: iso(meja.selesai_at),
  segmenAktifId: meja.segmen_aktif_id,
});

const keSegmenJam = (s: MejaSegmen): SegmenJam => ({
  id: s.id,
  urutan: s.urutan,
  aktivitas: s.aktivitas,
  durasiRencanaMenit: s.durasi_rencana_menit,
  status: s.status,
  mulaiAt: iso(s.mulai_at),
  selesaiAt: iso(s.selesai_at),
  jedaDetik: s.jeda_detik,
});

import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { detikPeserta, type StatusJam } from "@/contracts/clock";
import type { PulangRespons } from "@/contracts/meja";
import { Meja, MejaPeserta } from "@/models/meja";
import { StudySession } from "@/models/study-session";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { pastikanId } from "./grup";
import { requireMejaTerbuka } from "./izin-meja";
import { keStatusJam } from "./meja";
import { kirimNotifikasi } from "./notifikasi";
import { siarkanKeMeja } from "./realtime";

const SEDANG_JALAN = ["berlangsung", "istirahat", "jeda"];

// Isi pulang_at + durasi_detik dan buat study_sessions sumber Meja (statistik Dev 1); dipakai Pulang duluan dan Meja selesai
export async function pulangkanPeserta(peserta: MejaPeserta, jam: StatusJam, now: Date, transaction: Transaction): Promise<StudySession> {
  const durasi = detikPeserta(jam, peserta.meja_detik_saat_checkin ?? 0, null, now);
  await peserta.update({ pulang_at: now, durasi_detik: durasi }, { transaction });
  return StudySession.create(
    { profile_id: peserta.profile_id, sumber: "meja", meja_id: peserta.meja_id, topic_id: null, mode: null, durasi_rencana_menit: null, mulai_at: peserta.checkin_at!, selesai_at: now, durasi_detik: durasi },
    { transaction },
  );
}

// ---------- Pulang duluan ----------

// Hanya peserta yang sudah check-in, belum pulang, dan saat Meja berjalan
export async function pulangDuluan(mejaId: string, userId: string): Promise<PulangRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const sesi = await sequelize.transaction(async (transaction) => {
    // Kunci bersama: aksi jam Host menunggu, jadi detik Meja yang dipakai menghitung durasi tidak berubah di tengah jalan
    const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.SHARE });
    if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
    requireMejaTerbuka(meja);
    const peserta = await MejaPeserta.findOne({ where: { meja_id: mejaId, profile_id: userId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!peserta?.checkin_at) throw new HttpError("NOT_CHECKED_IN", "Anda belum mengonfirmasi kehadiran di Meja ini");
    if (peserta.pulang_at) throw new HttpError("NOT_CHECKED_IN", "Anda telah mengakhiri kehadiran di Meja ini");
    if (!SEDANG_JALAN.includes(meja.status)) throw new HttpError("INVALID_CLOCK_TRANSITION", "Kehadiran hanya dapat diakhiri saat Meja berlangsung");
    return pulangkanPeserta(peserta, keStatusJam(meja), new Date(), transaction);
  });
  await siarkanKeMeja(mejaId, { tipe: "pulang", profilId: userId, pulangAt: sesi.selesai_at!.toISOString() });
  return { durasiDetik: sesi.durasi_detik!, sesiId: sesi.id };
}

// ---------- Batalkan Meja ----------

// Hanya Host (bukan co-host) dan hanya sebelum Meja dimulai; peserta dan co-host diberi notifikasi
export async function batalkanMeja(mejaId: string, userId: string, alasan: string | undefined): Promise<void> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const alasanBatal = alasan?.trim() || null;
  await sequelize.transaction(async (transaction) => {
    const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
    if (meja.host_id !== userId) throw new HttpError("NOT_MEJA_HOST", "Hanya pemandu yang dapat membatalkan Meja");
    requireMejaTerbuka(meja);
    if (meja.status !== "terjadwal") throw new HttpError("MEJA_NOT_EDITABLE", "Meja yang sudah dimulai tidak dapat dibatalkan. Pilih Selesaikan Meja");
    await meja.update({ status: "dibatalkan", alasan_batal: alasanBatal }, { transaction });
    await kabariPembatalan(meja, alasanBatal, transaction);
  });
  await siarkanKeMeja(mejaId, { tipe: "dibatalkan", alasan: alasanBatal });
}

// Notifikasi lewat helper Dev 4 di dalam savepoint: jika gagal (misal tabel blokir Dev 5 belum ada), pembatalan tetap tersimpan
async function kabariPembatalan(meja: Meja, alasan: string | null, transaction: Transaction) {
  const peserta = await MejaPeserta.findAll({ where: { meja_id: meja.id }, attributes: ["profile_id"], transaction });
  const [grup] = await sequelize.query<{ nama: string }>("select nama from grup where id = $1", { bind: [meja.grup_id], type: QueryTypes.SELECT, transaction });
  const penerimaIds = [...peserta.map((p) => p.profile_id), ...(meja.cohost_id ? [meja.cohost_id] : [])];
  try {
    await sequelize.transaction({ transaction }, (savepoint) =>
      kirimNotifikasi(
        {
          penerimaIds,
          aktorId: meja.host_id,
          notifikasi: { jenis: "meja_batal", data: { mejaId: meja.id, grupNama: grup?.nama ?? "", topik: meja.topik, otomatis: false, alasan } },
        },
        savepoint,
      ),
    );
  } catch (e) {
    console.error(`Notifikasi pembatalan Meja ${meja.id} gagal dikirim`, e);
  }
}

// ---------- Keluarkan peserta ----------

// Hanya Host (sama seperti Batalkan Meja); Meja terkunci supaya tidak bentrok dengan aksi jam atau check-in
export async function keluarkanPeserta(mejaId: string, profilId: string, userId: string): Promise<void> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  pastikanId(profilId, "Peserta tidak ditemukan di Meja ini");
  await sequelize.transaction(async (transaction) => {
    const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
    if (meja.host_id !== userId) throw new HttpError("NOT_MEJA_HOST", "Hanya pemandu yang dapat mengeluarkan peserta");
    requireMejaTerbuka(meja);
    if (profilId === userId) throw new HttpError("FORBIDDEN", "Pemandu tidak dapat mengeluarkan dirinya sendiri");
    const keluar = await keluarkanDariMeja(meja, profilId, new Date(), transaction);
    if (!keluar) throw new HttpError("NOT_FOUND", "Peserta tidak ditemukan di Meja ini");
  });
  await siarkanKeMeja(mejaId, { tipe: "dikeluarkan", profilId });
}

// Waktu peserta yang sedang hadir di Meja berjalan tetap disimpan sampai saat dikeluarkan; juga bisa dipakai pembekuan (Dev 2)
export async function keluarkanDariMeja(meja: Meja, profilId: string, now: Date, transaction: Transaction): Promise<boolean> {
  const peserta = await MejaPeserta.findOne({ where: { meja_id: meja.id, profile_id: profilId }, transaction, lock: transaction.LOCK.UPDATE });
  if (!peserta) return false;
  if (peserta.checkin_at && !peserta.pulang_at && SEDANG_JALAN.includes(meja.status)) await pulangkanPeserta(peserta, keStatusJam(meja), now, transaction);
  await peserta.destroy({ transaction });
  return true;
}

import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Op, type Transaction } from "sequelize";
import { detikMeja } from "@/contracts/clock";
import type { CheckinRespons, QrRespons } from "@/contracts/meja";
import { Meja, MejaPeserta } from "@/models/meja";
import { Profile } from "@/models/profile";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { pastikanId, tambahAnggota } from "./grup";
import { type IzinIkutMeja, wajibBolehIkutMeja } from "./izin-grup";
import { requireHost, requireMejaTerbuka } from "./izin-meja";
import { keJam, keProfil, keSaya } from "./meja";
import { siarkanKeMeja } from "./realtime";

const JENDELA_MS = 60_000;
const SEDANG_JALAN = ["berlangsung", "istirahat", "jeda"];

// ---------- Gabung & batal gabung ----------

// Gabung dua kali tidak error (cukup tetap tercatat sekali)
export async function gabungMeja(mejaId: string, userId: string): Promise<void> {
  const izin = await wajibBolehIkutMeja(mejaId, userId);
  await sequelize.transaction(async (transaction) => {
    await kunciMejaTerbuka(mejaId, transaction);
    await jadikanPeserta(izin, mejaId, userId, transaction);
  });
}

// Hanya sebelum check-in; setelah check-in pakai Pulang duluan
export async function batalGabungMeja(mejaId: string, userId: string): Promise<void> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  await sequelize.transaction(async (transaction) => {
    await kunciMejaTerbuka(mejaId, transaction);
    const peserta = await ambilPeserta(mejaId, userId, transaction);
    if (!peserta) throw new HttpError("NOT_FOUND", "Anda belum bergabung dengan Meja ini");
    if (peserta.checkin_at) throw new HttpError("ALREADY_CHECKED_IN", "Anda sudah mengonfirmasi kehadiran. Pilih Akhiri kehadiran");
    await peserta.destroy({ transaction });
  });
}

// ---------- QR kedatangan (ADR-0006) ----------

export async function buatQr(mejaId: string, userId: string): Promise<QrRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  const meja = await Meja.scope("qr").findByPk(mejaId);
  if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  requireHost(meja, userId);
  requireMejaTerbuka(meja);
  const jendela = Math.floor(Date.now() / JENDELA_MS);
  return {
    token: `${meja.id}.${jendela}.${tandaTangan(meja.id, meja.qr_secret, jendela)}`,
    berlakuSampai: new Date((jendela + 1) * JENDELA_MS).toISOString(),
  };
}

// Token = id Meja . nomor jendela 60 detik . HMAC(qr_secret); hanya jendela ini dan sebelumnya yang diterima
const tandaTangan = (mejaId: string, secret: string, jendela: number) =>
  createHmac("sha256", secret).update(`${mejaId}.${jendela}`).digest("base64url");

function tokenSah(meja: Meja, token: string, now: Date): boolean {
  const bagian = token.split(".");
  const jendela = Number(bagian[1]);
  const sekarang = Math.floor(now.getTime() / JENDELA_MS);
  if (bagian.length !== 3 || bagian[0] !== meja.id || (jendela !== sekarang && jendela !== sekarang - 1)) return false;
  const harap = Buffer.from(tandaTangan(meja.id, meja.qr_secret, jendela));
  const dapat = Buffer.from(bagian[2]);
  return harap.length === dapat.length && timingSafeEqual(harap, dapat);
}

// ---------- Check-in ----------

// Belum gabung → otomatis gabung dengan aturan yang sama seperti POST /join
export async function checkinMeja(mejaId: string, userId: string, token?: string): Promise<CheckinRespons> {
  pastikanId(mejaId, "Meja tidak ditemukan");
  if (token !== undefined) {
    const awal = await Meja.scope("qr").findByPk(mejaId);
    if (!awal) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
    if (!tokenSah(awal, token, new Date())) throw new HttpError("INVALID_QR_TOKEN", "QR tidak valid atau sudah kedaluwarsa, pindai ulang");
  }

  const { meja, peserta } = await sequelize.transaction(async (transaction) => {
    const meja = await kunciMejaTerbuka(mejaId, transaction);
    const now = new Date();
    if (token === undefined) {
      requireHost(meja, userId);
      if (!SEDANG_JALAN.includes(meja.status)) throw new HttpError("INVALID_CLOCK_TRANSITION", "Konfirmasi kehadiran mandiri tersedia setelah Meja dimulai");
    }
    const izin = await wajibBolehIkutMeja(mejaId, userId, transaction);
    cekHariIni(meja, now);
    const { peserta, baru } = await catatKehadiran(meja, izin, userId, now, transaction);
    if (!baru) throw new HttpError("ALREADY_CHECKED_IN", "Anda sudah mengonfirmasi kehadiran di Meja ini");
    return { meja, peserta };
  });

  await siarkanCheckin(peserta);
  return { saya: keSaya(meja, peserta, userId), jam: keJam(meja) };
}

export async function catatKehadiran(meja: Meja, izin: IzinIkutMeja, userId: string, now: Date, transaction: Transaction) {
  await jadikanPeserta(izin, meja.id, userId, transaction);
  const peserta = (await ambilPeserta(meja.id, userId, transaction))!;
  if (peserta.checkin_at) return { peserta, baru: false };
  await peserta.update({ checkin_at: now, meja_detik_saat_checkin: detikMeja(keJam(meja), now) }, { transaction });
  return { peserta, baru: true };
}

export async function siarkanCheckin(peserta: MejaPeserta) {
  if (!peserta.checkin_at) return;
  const [profil, jumlahHadir] = await Promise.all([
    Profile.findByPk(peserta.profile_id, { attributes: ["id", "username", "nama"] }),
    MejaPeserta.count({ where: { meja_id: peserta.meja_id, checkin_at: { [Op.ne]: null } } }),
  ]);
  if (profil) await siarkanKeMeja(peserta.meja_id, { tipe: "checkin", profil: keProfil(profil), checkinAt: peserta.checkin_at.toISOString(), jumlahHadir });
}

const tanggalWib = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });

// Meja yang sedang jalan selalu boleh; yang masih terjadwal hanya pada tanggal mulainya (WIB)
function cekHariIni(meja: Meja, now: Date) {
  if (SEDANG_JALAN.includes(meja.status)) return;
  if (tanggalWib(meja.mulai_rencana) !== tanggalWib(now)) throw new HttpError("MEJA_NOT_TODAY", "Konfirmasi kehadiran hanya tersedia pada hari pelaksanaan Meja");
}

// ---------- Bersama ----------

// Kunci bersama: aksi Host yang mengubah status (mulai, batal, selesai) menunggu sampai gabung/check-in ini selesai
async function kunciMejaTerbuka(mejaId: string, transaction: Transaction): Promise<Meja> {
  const meja = await Meja.findByPk(mejaId, { transaction, lock: transaction.LOCK.SHARE });
  if (!meja) throw new HttpError("NOT_FOUND", "Meja tidak ditemukan");
  requireMejaTerbuka(meja);
  return meja;
}

const ambilPeserta = (mejaId: string, userId: string, transaction: Transaction) =>
  MejaPeserta.findOne({ where: { meja_id: mejaId, profile_id: userId }, transaction, lock: transaction.LOCK.UPDATE });

// Grup publik: yang belum anggota dijadikan anggota di transaksi yang sama (aturan izin-grup Dev 2)
async function jadikanPeserta(izin: IzinIkutMeja, mejaId: string, userId: string, transaction: Transaction) {
  if (izin.perluGabungGrup) await tambahAnggota(izin.grupId, userId, transaction).catch(abaikanSudahAnggota);
  await MejaPeserta.bulkCreate([{ meja_id: mejaId, profile_id: userId }], { ignoreDuplicates: true, transaction });
}

// Dua request bersamaan bisa sama-sama melihat "belum anggota"; yang kalah cukup diabaikan
function abaikanSudahAnggota(e: unknown) {
  if (!(e instanceof HttpError && e.code === "ALREADY_MEMBER")) throw e;
}

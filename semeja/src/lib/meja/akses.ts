// Cek hak akses di server: keanggotaan Grup, pembekuan, dan blokir (tabel milik Dev 2 & Dev 5, nama kolom sesuai ERD)
import "server-only";
import { Op } from "sequelize";
import type { KeanggotaanSaya } from "@/contracts";
import { db, polos } from "@/db";
import { isoUtcAtauNull } from "./mapper";

// Status saya di satu Grup: anggota, peran, izin buka Meja, permintaan pending, dan pembekuan aktif (ADR-0012)
export async function ambilKeanggotaan(grupId: string, userId: string): Promise<KeanggotaanSaya> {
  const { GrupAnggota, GrupPermintaan, GrupPembekuan } = db();
  const [anggota, permintaan, beku] = await Promise.all([
    GrupAnggota.findOne({ where: { grup_id: grupId, profile_id: userId } }),
    GrupPermintaan.findOne({ where: { grup_id: grupId, profile_id: userId, status: "pending" } }),
    GrupPembekuan.findOne({
      where: { grup_id: grupId, profile_id: userId, dibatalkan_at: null, sampai: { [Op.gt]: new Date() } },
      order: [["sampai", "DESC"]],
    }),
  ]);
  const a = polos<{ peran: "owner" | "anggota"; boleh_buka_meja: boolean } | null>(anggota);

  return {
    isAnggota: Boolean(a),
    peran: a?.peran ?? null,
    bolehBukaMeja: a?.peran === "owner" || a?.boleh_buka_meja === true,
    permintaanPending: Boolean(permintaan),
    dibekukanSampai: isoUtcAtauNull(polos<{ sampai: string } | null>(beku)?.sampai ?? null),
  };
}

// true jika pemblokirId memblokir userId (yang diblokir tidak boleh melihat Meja pemblokir)
export async function diblokirOleh(pemblokirId: string, userId: string): Promise<boolean> {
  const ada = await db().Blokir.findOne({ where: { pemblokir_id: pemblokirId, diblokir_id: userId } });
  return Boolean(ada);
}

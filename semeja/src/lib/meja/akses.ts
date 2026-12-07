// Cek hak akses di server: keanggotaan Grup, pembekuan, dan blokir (tabel milik Dev 2 & Dev 5, nama kolom sesuai ERD)
import "server-only";
import type { KeanggotaanSaya } from "@/contracts";
import { supabaseAdmin as db } from "@/lib/supabase-admin";
import { isoUtcAtauNull } from "./mapper";

// Status saya di satu Grup: anggota, peran, izin buka Meja, permintaan pending, dan pembekuan aktif (ADR-0012)
export async function ambilKeanggotaan(grupId: string, userId: string): Promise<KeanggotaanSaya> {
  const [{ data: anggota }, { data: permintaan }, { data: beku }] = await Promise.all([
    db.from("grup_anggota").select("peran, boleh_buka_meja").eq("grup_id", grupId).eq("profile_id", userId).maybeSingle(),
    db.from("grup_permintaan").select("id").eq("grup_id", grupId).eq("profile_id", userId).eq("status", "pending").maybeSingle(),
    db
      .from("grup_pembekuan")
      .select("sampai")
      .eq("grup_id", grupId)
      .eq("profile_id", userId)
      .is("dibatalkan_at", null)
      .gt("sampai", new Date().toISOString())
      .order("sampai", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    isAnggota: Boolean(anggota),
    peran: anggota?.peran ?? null,
    bolehBukaMeja: anggota?.peran === "owner" || anggota?.boleh_buka_meja === true,
    permintaanPending: Boolean(permintaan),
    dibekukanSampai: isoUtcAtauNull(beku?.sampai ?? null),
  };
}

// true jika pemblokirId memblokir userId (yang diblokir tidak boleh melihat Meja pemblokir)
export async function diblokirOleh(pemblokirId: string, userId: string): Promise<boolean> {
  const { data } = await db.from("blokir").select("pemblokir_id").eq("pemblokir_id", pemblokirId).eq("diblokir_id", userId).maybeSingle();
  return Boolean(data);
}

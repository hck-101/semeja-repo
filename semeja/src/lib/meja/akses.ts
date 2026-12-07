// Cek hak akses di server: keanggotaan Grup dan blokir (tabel milik Dev 2 & Dev 5, nama kolom sesuai ERD)
import "server-only";
import type { KeanggotaanSaya } from "@/contracts";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Status saya di satu Grup: anggota atau bukan, peran, izin buka Meja, permintaan yang masih menunggu
export async function ambilKeanggotaan(grupId: string, userId: string): Promise<KeanggotaanSaya> {
  const db = supabaseAdmin();
  const [{ data: anggota }, { data: permintaan }] = await Promise.all([
    db.from("grup_anggota").select("peran, boleh_buka_meja").eq("grup_id", grupId).eq("profile_id", userId).maybeSingle(),
    db.from("grup_permintaan").select("id").eq("grup_id", grupId).eq("profile_id", userId).eq("status", "pending").maybeSingle(),
  ]);

  return {
    isAnggota: Boolean(anggota),
    peran: anggota?.peran ?? null,
    bolehBukaMeja: anggota?.peran === "owner" || anggota?.boleh_buka_meja === true,
    permintaanPending: Boolean(permintaan),
  };
}

// true jika pemblokirId memblokir userId (yang diblokir tidak boleh melihat Meja pemblokir)
export async function diblokirOleh(pemblokirId: string, userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin()
    .from("blokir")
    .select("pemblokir_id")
    .eq("pemblokir_id", pemblokirId)
    .eq("diblokir_id", userId)
    .maybeSingle();
  return Boolean(data);
}

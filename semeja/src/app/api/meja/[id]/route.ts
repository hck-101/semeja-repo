// GET /api/meja/:id — detail Meja; PATCH /api/meja/:id — Host/co-host mengubah Meja yang belum dimulai
import { UbahMejaBody } from "@/contracts";
import { ambilUser, bacaBody } from "@/lib/api/request";
import { GagalApi, ok, tanganiApi } from "@/lib/api/respons";
import { ambilKeanggotaan } from "@/lib/meja/akses";
import { ambilMejaDetail, ambilMejaGabungan } from "@/lib/meja/detail";
import { segmenRencanaKeBaris } from "@/lib/meja/mapper";
import { kolomUbahMeja, MAKS_TOTAL_MENIT, totalMenit } from "@/lib/meja/ubah";
import { supabaseAdmin } from "@/lib/supabase/admin";

const TOLERANSI_MULAI_MS = 5 * 60_000;

export const GET = tanganiApi(async (req, ctx: RouteContext<"/api/meja/[id]">) => {
  const user = await ambilUser(req);
  const { id } = await ctx.params;
  return ok(await ambilMejaDetail(id, user.id));
});

export const PATCH = tanganiApi(async (req, ctx: RouteContext<"/api/meja/[id]">) => {
  const user = await ambilUser(req);
  const { id } = await ctx.params;
  const body = await bacaBody(req, UbahMejaBody);
  const db = supabaseAdmin();

  // 1. Hanya Host/co-host, dan hanya selama Meja masih terjadwal
  const meja = await ambilMejaGabungan(id, user.id);
  if (user.id !== meja.host_id && user.id !== meja.cohost_id) throw new GagalApi("NOT_MEJA_HOST");
  if (meja.status !== "terjadwal") throw new GagalApi("MEJA_NOT_EDITABLE");

  // 2. Aturan yang sama dengan Buka Meja: jam mulai belum lewat, total rundown maks. 12 jam
  if (body.mulaiRencana && Date.parse(body.mulaiRencana) < Date.now() - TOLERANSI_MULAI_MS) {
    throw new GagalApi("VALIDATION_FAILED", undefined, { mulaiRencana: "Jam mulai sudah lewat" });
  }
  if (body.segmen && totalMenit(body.segmen) > MAKS_TOTAL_MENIT) throw new GagalApi("INVALID_TIME_RANGE");

  // 3. Tempat baru: harus ada, dan Grup publik hanya boleh tempat umum
  if (body.tempatId && body.tempatId !== meja.tempat_id) {
    const { data: tempat } = await db.from("tempat").select("id, is_publik").eq("id", body.tempatId).maybeSingle();
    if (!tempat) throw new GagalApi("PLACE_NOT_FOUND");
    if (meja.grup.visibilitas === "publik" && !tempat.is_publik) throw new GagalApi("PLACE_NOT_PUBLIC");
  }

  // 4. Co-host baru: anggota Grup dan bukan Host (null = hapus co-host)
  if (body.cohostId) {
    if (body.cohostId === meja.host_id) {
      throw new GagalApi("VALIDATION_FAILED", undefined, { cohostId: "Host tidak bisa menjadi co-host" });
    }
    const cohost = await ambilKeanggotaan(meja.grup_id, body.cohostId);
    if (!cohost.isAnggota) throw new GagalApi("VALIDATION_FAILED", undefined, { cohostId: "Co-host harus anggota Grup" });
  }

  // 5. Update meja; filter status=terjadwal mencegah edit jika Host baru saja menekan Mulai
  const kolom = kolomUbahMeja(body, meja, meja.segmen);
  if (Object.keys(kolom).length > 0) {
    const { data: diubah, error } = await db.from("meja").update(kolom).eq("id", id).eq("status", "terjadwal").select("id");
    if (error) throw error;
    if (diubah.length === 0) throw new GagalApi("MEJA_NOT_EDITABLE");
  }

  // 6. Ganti seluruh rundown; jika insert gagal, kembalikan rundown dan kolom meja yang lama
  if (body.segmen) {
    const segmenLama = meja.segmen.map(({ meja_id, urutan, aktivitas, catatan, durasi_rencana_menit }) => ({ meja_id, urutan, aktivitas, catatan, durasi_rencana_menit }));
    await db.from("meja_segmen").delete().eq("meja_id", id);
    const { error } = await db.from("meja_segmen").insert(segmenRencanaKeBaris(id, body.segmen));
    if (error) {
      await db.from("meja_segmen").insert(segmenLama);
      const kolomLama = Object.fromEntries(Object.keys(kolom).map((k) => [k, meja[k as keyof typeof kolom]]));
      if (Object.keys(kolomLama).length > 0) await db.from("meja").update(kolomLama).eq("id", id);
      throw error;
    }
  }

  return ok(await ambilMejaDetail(id, user.id));
});

// POST /api/groups/:id/meja — Host membuka Meja baru di Grup (US-07)
import { BuatMejaBody } from "@/contracts";
import { ambilUser, bacaBody } from "@/lib/api/request";
import { GagalApi, ok, tanganiApi } from "@/lib/api/respons";
import { ambilKeanggotaan } from "@/lib/meja/akses";
import { ambilMejaDetail } from "@/lib/meja/detail";
import { hitungSelesaiRencana, segmenRencanaKeBaris } from "@/lib/meja/mapper";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Jam mulai boleh mundur sedikit (misal Host mengisi form pas jamnya), tapi tidak lebih dari 5 menit
const TOLERANSI_MULAI_MS = 5 * 60_000;

export const POST = tanganiApi(async (req, ctx: RouteContext<"/api/groups/[id]/meja">) => {
  const user = await ambilUser(req);
  const { id: grupId } = await ctx.params;
  const body = await bacaBody(req, BuatMejaBody);
  const db = supabaseAdmin();

  // 1. Grup harus ada, dan saya Owner atau anggota yang diberi izin buka Meja
  const { data: grup } = await db.from("grup").select("id, visibilitas").eq("id", grupId).maybeSingle();
  if (!grup) throw new GagalApi("NOT_FOUND");
  const keanggotaan = await ambilKeanggotaan(grupId, user.id);
  if (!keanggotaan.bolehBukaMeja) throw new GagalApi("CANNOT_OPEN_MEJA");

  // 2. Jam mulai tidak boleh di masa lalu
  if (Date.parse(body.mulaiRencana) < Date.now() - TOLERANSI_MULAI_MS) {
    throw new GagalApi("VALIDATION_FAILED", undefined, { mulaiRencana: "Jam mulai sudah lewat" });
  }

  // 3. Tempat harus ada; Grup publik hanya boleh tempat umum
  const { data: tempat } = await db.from("tempat").select("id, is_publik").eq("id", body.tempatId).maybeSingle();
  if (!tempat) throw new GagalApi("PLACE_NOT_FOUND");
  if (grup.visibilitas === "publik" && !tempat.is_publik) throw new GagalApi("PLACE_NOT_PUBLIC");

  // 4. Co-host (opsional) harus anggota Grup dan bukan saya sendiri
  if (body.cohostId) {
    if (body.cohostId === user.id) {
      throw new GagalApi("VALIDATION_FAILED", undefined, { cohostId: "Host tidak bisa menjadi co-host" });
    }
    const cohost = await ambilKeanggotaan(grupId, body.cohostId);
    if (!cohost.isAnggota) throw new GagalApi("VALIDATION_FAILED", undefined, { cohostId: "Co-host harus anggota Grup" });
  }

  // 5. Simpan Meja; jam selesai dihitung server dari total durasi segmen
  const { data: meja, error: errMeja } = await db
    .from("meja")
    .insert({
      grup_id: grupId,
      host_id: user.id,
      cohost_id: body.cohostId ?? null,
      tempat_id: body.tempatId,
      mapel: body.mapel,
      topik: body.topik,
      mulai_rencana: body.mulaiRencana,
      selesai_rencana: hitungSelesaiRencana(body.mulaiRencana, body.segmen),
      patokan_teks: body.patokanTeks ?? null,
      patokan_foto_path: body.patokanFotoPath ?? null,
      suasana: body.suasana ?? null,
    })
    .select("id")
    .single();
  if (errMeja) throw errMeja;

  // 6. Simpan rundown; jika gagal, hapus lagi Mejanya (supabase-js tidak punya transaksi)
  const { error: errSegmen } = await db.from("meja_segmen").insert(segmenRencanaKeBaris(meja.id, body.segmen));
  if (errSegmen) {
    await db.from("meja").delete().eq("id", meja.id);
    throw errSegmen;
  }

  // TODO(Dev 4, P1): notifikasi "meja_baru" ke semua anggota Grup

  return ok(await ambilMejaDetail(meja.id, user.id), 201);
});

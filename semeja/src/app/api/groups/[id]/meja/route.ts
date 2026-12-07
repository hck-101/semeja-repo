// POST /api/groups/:id/meja — Host membuka Meja baru di Grup (US-07)
import { BuatMejaBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { ambilKeanggotaan } from "@/lib/meja/akses";
import { ambilMejaDetail } from "@/lib/meja/detail";
import { cekMateri, gantiMateri } from "@/lib/meja/materi";
import { hitungSelesaiRencana, segmenRencanaKeBaris } from "@/lib/meja/mapper";
import { supabaseAdmin as db } from "@/lib/supabase-admin";

// Jam mulai boleh mundur sedikit (misal Host mengisi form pas jamnya), tapi tidak lebih dari 5 menit
const TOLERANSI_MULAI_MS = 5 * 60_000;

export const POST = handle(async (req, ctx: RouteContext<"/api/groups/[id]/meja">) => {
  const user = await requireUser(req);
  const { id: grupId } = await ctx.params;
  const body = await parseBody(req, BuatMejaBody);

  // 1. Grup harus ada, saya Owner/anggota berizin, dan tidak sedang dibekukan di Grup ini (ADR-0012)
  const { data: grup } = await db.from("grup").select("id, visibilitas").eq("id", grupId).maybeSingle();
  if (!grup) throw new HttpError("NOT_FOUND");
  const keanggotaan = await ambilKeanggotaan(grupId, user.id);
  if (!keanggotaan.bolehBukaMeja) throw new HttpError("CANNOT_OPEN_MEJA");
  if (keanggotaan.dibekukanSampai) throw new HttpError("FROZEN_IN_GROUP");

  // 2. Jam mulai tidak boleh di masa lalu
  if (Date.parse(body.mulaiRencana) < Date.now() - TOLERANSI_MULAI_MS) {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { mulaiRencana: "Jam mulai sudah lewat" });
  }

  // 3. Tempat harus ada; Grup publik hanya boleh tempat umum
  const { data: tempat } = await db.from("tempat").select("id, is_publik").eq("id", body.tempatId).maybeSingle();
  if (!tempat) throw new HttpError("PLACE_NOT_FOUND");
  if (grup.visibilitas === "publik" && !tempat.is_publik) throw new HttpError("PLACE_NOT_PUBLIC");

  // 4. Co-host (opsional) harus anggota Grup dan bukan saya sendiri
  if (body.cohostId) {
    if (body.cohostId === user.id) {
      throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cohostId: "Host tidak bisa menjadi co-host" });
    }
    const cohost = await ambilKeanggotaan(grupId, body.cohostId);
    if (!cohost.isAnggota) throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cohostId: "Co-host harus anggota Grup" });
  }

  // 5. Materi (opsional) harus item Rak Grup ini
  await cekMateri(grupId, body.materiRakIds);

  // 6. Simpan Meja; jam selesai dihitung server dari total durasi segmen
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

  // 7. Simpan rundown dan materi; jika gagal, hapus lagi Mejanya (supabase-js tidak punya transaksi)
  try {
    const { error: errSegmen } = await db.from("meja_segmen").insert(segmenRencanaKeBaris(meja.id, body.segmen));
    if (errSegmen) throw errSegmen;
    await gantiMateri(meja.id, body.materiRakIds);
  } catch (err) {
    await db.from("meja").delete().eq("id", meja.id);
    throw err;
  }

  // TODO(Dev 4, P1): notifikasi "meja_baru" ke semua anggota Grup

  return ok(await ambilMejaDetail(meja.id, user.id), 201);
});

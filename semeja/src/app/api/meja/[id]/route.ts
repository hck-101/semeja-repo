// GET /api/meja/:id — detail Meja; PATCH /api/meja/:id — Host/co-host mengubah Meja yang belum dimulai
import { UbahMejaBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilKeanggotaan, requireHost } from "@/lib/meja/akses";
import { ambilMejaDetail, ambilMejaGabungan } from "@/lib/meja/detail";
import { segmenRencanaKeBaris } from "@/lib/meja/mapper";
import { cekMateri, gantiMateri } from "@/lib/meja/materi";
import { polos } from "@/lib/meja/polos";
import { kolomUbahMeja, MAKS_TOTAL_MENIT, totalMenit } from "@/lib/meja/ubah";
import { Meja, MejaSegmen } from "@/models/meja";
import { Tempat } from "@/models/terkait-meja";

const TOLERANSI_MULAI_MS = 5 * 60_000;

export const GET = handle(async (req, ctx: RouteContext<"/api/meja/[id]">) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  return ok(await ambilMejaDetail(id, user.id));
});

export const PATCH = handle(async (req, ctx: RouteContext<"/api/meja/[id]">) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const body = await parseBody(req, UbahMejaBody);

  // 1. Hanya Host/co-host, dan hanya selama Meja masih terjadwal
  const meja = await ambilMejaGabungan(id, user.id);
  requireHost(meja, user.id);
  if (meja.status !== "terjadwal") throw new HttpError("MEJA_NOT_EDITABLE");

  // 2. Aturan yang sama dengan Buka Meja: jam mulai belum lewat, total rundown maks. 12 jam
  if (body.mulaiRencana && Date.parse(body.mulaiRencana) < Date.now() - TOLERANSI_MULAI_MS) {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { mulaiRencana: "Jam mulai sudah lewat" });
  }
  if (body.segmen && totalMenit(body.segmen) > MAKS_TOTAL_MENIT) throw new HttpError("INVALID_TIME_RANGE");

  // 3. Tempat baru: harus ada, dan Grup publik hanya boleh tempat umum
  if (body.tempatId && body.tempatId !== meja.tempat_id) {
    const tempat = polos<{ is_publik: boolean } | null>(await Tempat.findByPk(body.tempatId, { attributes: ["id", "is_publik"] }));
    if (!tempat) throw new HttpError("PLACE_NOT_FOUND");
    if (meja.grup.visibilitas === "publik" && !tempat.is_publik) throw new HttpError("PLACE_NOT_PUBLIC");
  }

  // 4. Co-host baru: anggota Grup dan bukan Host (null = hapus co-host)
  if (body.cohostId) {
    if (body.cohostId === meja.host_id) {
      throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cohostId: "Host tidak bisa menjadi co-host" });
    }
    const cohost = await ambilKeanggotaan(meja.grup_id, body.cohostId);
    if (!cohost.isAnggota) throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cohostId: "Co-host harus anggota Grup" });
  }

  // 5. Materi baru (opsional) harus item Rak Grup ini
  if (body.materiRakIds) await cekMateri(meja.grup_id, body.materiRakIds);

  // 6. Simpan semua perubahan dalam satu transaksi; gagal di tengah = tidak ada yang berubah
  const kolom = kolomUbahMeja(body, meja, meja.segmen);
  await sequelize.transaction(async (transaction) => {
    // Filter status=terjadwal mencegah edit jika Host baru saja menekan Mulai
    const [diubah] = await Meja.update({ ...kolom, status: "terjadwal" }, { where: { id, status: "terjadwal" }, transaction });
    if (diubah === 0) throw new HttpError("MEJA_NOT_EDITABLE");

    if (body.segmen) {
      await MejaSegmen.destroy({ where: { meja_id: id }, transaction });
      await MejaSegmen.bulkCreate(segmenRencanaKeBaris(id, body.segmen), { transaction });
    }
    if (body.materiRakIds) await gantiMateri(id, body.materiRakIds, transaction);
  });

  return ok(await ambilMejaDetail(id, user.id));
});

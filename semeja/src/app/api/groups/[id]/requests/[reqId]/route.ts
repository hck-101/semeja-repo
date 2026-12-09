// Route Handler `PATCH /api/groups/:id/requests/:reqId` (Dev 2): Owner menerima atau menolak permintaan gabung.
import { QueryTypes } from "sequelize";
import { PutuskanPermintaanBody } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilPermintaan, kirimNotifikasiGrup, pastikanId, type KonteksRoute } from "@/lib/grup";
import { wajibOwner } from "@/lib/izin-grup";

/**
 * PATCH /api/groups/:id/requests/:reqId — putuskan permintaan gabung.
 * Izin: hanya Owner. Body: `PutuskanPermintaanBody`. `diterima` → pemohon jadi anggota.
 * Pemohon mendapat notifikasi `permintaan_diterima` / `permintaan_ditolak`.
 * TODO(keputusan tim): memutuskan ulang permintaan yang sudah diputuskan belum diatur dokumen;
 * sementara status ditimpa (anggota yang sudah masuk tidak dikeluarkan).
 * @returns `Permintaan` terbaru.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER, 404 NOT_FOUND.
 */
export const PATCH = handle(async (req: Request, ctx: KonteksRoute<{ id: string; reqId: string }>) => {
  const user = await requireUser(req);
  const { id, reqId } = await ctx.params;
  await wajibOwner(id, user.id);
  pastikanId(reqId, "Permintaan tidak ditemukan");
  const { status } = await parseBody(req, PutuskanPermintaanBody);

  // Satu transaksi: status "diterima" dan baris anggota harus tersimpan bersama.
  await sequelize.transaction(async (transaction) => {
    // Filter grup_id supaya Owner Grup A tidak bisa memutuskan permintaan milik Grup B.
    const baris = await sequelize.query<{ profile_id: string }>(
      `update grup_permintaan
          set status = $3, decided_at = now()
        where id = $1 and grup_id = $2
        returning profile_id`,
      { bind: [reqId, id, status], type: QueryTypes.SELECT, transaction },
    );
    const pemohonId = baris[0]?.profile_id;
    if (!pemohonId) throw new HttpError("NOT_FOUND", "Permintaan tidak ditemukan");

    if (status === "diterima") {
      // do nothing jika pemohon sudah anggota (misal sudah masuk lewat kode undangan).
      await sequelize.query(
        `insert into grup_anggota (grup_id, profile_id, peran)
         values ($1, $2, 'anggota')
         on conflict (grup_id, profile_id) do nothing`,
        { bind: [id, pemohonId], transaction },
      );
    }

    // Kabari pemohon soal keputusan Owner, di transaksi yang sama dengan perubahan statusnya.
    const [grup] = await sequelize.query<{ nama: string }>("select nama from grup where id = $1", {
      bind: [id],
      type: QueryTypes.SELECT,
      transaction,
    });
    await kirimNotifikasiGrup(
      {
        penerimaIds: [pemohonId],
        aktorId: user.id,
        notifikasi: {
          jenis: status === "diterima" ? "permintaan_diterima" : "permintaan_ditolak",
          data: { grupId: id, grupNama: grup?.nama ?? "" },
        },
      },
      transaction,
    );
  });

  return ok(await ambilPermintaan(reqId));
});

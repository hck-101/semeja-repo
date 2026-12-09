import { QueryTypes } from "sequelize";
import { LaporanBody } from "@/contracts/moderasi";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { wajibAnggota } from "@/lib/izin-grup";
import { kirimNotifikasi } from "@/lib/notifikasi";

/**
 * POST /api/reports — anggota Grup melaporkan anggota, Meja, atau item Rak di Grup itu.
 * Laporan ditangani Owner Grup (ADR-0012), jadi Owner sendiri tidak bisa dilaporkan.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const body = await parseBody(req, LaporanBody);
  await wajibAnggota(body.grupId, user.id); // 403 NOT_GROUP_MEMBER

  const [grup] = await sequelize.query<{ nama: string; owner_id: string }>(
    "select nama, owner_id from grup where id = :grupId",
    { replacements: { grupId: body.grupId }, type: QueryTypes.SELECT },
  );
  if (!grup) throw new HttpError("NOT_FOUND", "Grup tidak ditemukan.");

  // Siapa yang bertanggung jawab atas target: dipakai untuk menolak laporan terhadap Owner.
  const penanggungJawab = await cariPenanggungJawab(body.grupId, body.targetJenis, body.targetId);
  if (!penanggungJawab) throw new HttpError("NOT_FOUND", "Yang dilaporkan tidak ditemukan di Grup ini.");
  if (penanggungJawab === grup.owner_id) throw new HttpError("CANNOT_REPORT_OWNER", "Pemilik Grup tidak dapat dilaporkan.");
  if (penanggungJawab === user.id) throw new HttpError("VALIDATION_FAILED", "Tidak dapat melaporkan diri sendiri.");

  // Simpan laporan dan kabari Owner dalam satu transaksi.
  const id = await sequelize.transaction(async (transaction) => {
    const [baris] = await sequelize.query<{ id: string }>(
      `insert into laporan (grup_id, pelapor_id, target_jenis, target_id, alasan, detail)
       values (:grupId, :pelaporId, :targetJenis, :targetId, :alasan, :detail) returning id`,
      {
        replacements: { ...body, pelaporId: user.id, detail: body.detail ?? null },
        type: QueryTypes.SELECT,
        transaction,
      },
    );
    await kirimNotifikasi(
      {
        penerimaIds: [grup.owner_id],
        aktorId: user.id,
        notifikasi: { jenis: "laporan_baru", data: { grupId: body.grupId, grupNama: grup.nama } },
      },
      transaction,
    );
    return baris.id;
  });

  return ok({ id }, 201);
});

/** Id pengguna yang bertanggung jawab atas target, atau null kalau target tidak ada di Grup itu. */
async function cariPenanggungJawab(grupId: string, jenis: string, targetId: string): Promise<string | null> {
  const sql: Record<string, string> = {
    user: "select profile_id as id from grup_anggota where grup_id = :grupId and profile_id = :targetId",
    meja: "select host_id as id from meja where grup_id = :grupId and id = :targetId",
    rak_item: "select uploader_id as id from rak_item where grup_id = :grupId and id = :targetId",
  };
  if (!sql[jenis]) return null;

  const [baris] = await sequelize.query<{ id: string }>(sql[jenis], {
    replacements: { grupId, targetId },
    type: QueryTypes.SELECT,
  });
  return baris?.id ?? null;
}

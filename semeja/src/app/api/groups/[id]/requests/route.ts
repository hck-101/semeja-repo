// Route Handler `/api/groups/:id/requests` (Dev 2): kirim dan lihat permintaan gabung Grup privat.
import { QueryTypes } from "sequelize";
import { PermintaanBody, StatusPermintaan } from "@/contracts";
import { handle, HttpError, ok, parseBody, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilGrupDasar, ambilPermintaan, daftarPermintaan, kirimNotifikasiGrup, type KonteksRoute } from "@/lib/grup";
import { ambilKeanggotaan, wajibOwner } from "@/lib/izin-grup";

type Konteks = KonteksRoute<{ id: string }>;

/**
 * POST /api/groups/:id/requests — kirim permintaan gabung Grup privat.
 * Izin: login. Body: `PermintaanBody`. Owner mendapat notifikasi `permintaan_gabung`.
 * @returns 201 `Permintaan`.
 * @throws 404 NOT_FOUND, 403 FORBIDDEN (Grup publik), 409 ALREADY_MEMBER, 409 REQUEST_ALREADY_PENDING.
 */
export const POST = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  const body = await parseBody(req, PermintaanBody);

  const grup = await ambilGrupDasar(id);
  // TODO(keputusan tim): api.md hanya menyebut permintaan untuk Grup privat; penanganan Grup publik
  // tidak diatur. Sementara ditolak 403 FORBIDDEN (Grup publik cukup lewat /join).
  if (grup.visibilitas === "publik") throw new HttpError("FORBIDDEN", "Grup publik: gunakan /join");
  if (await ambilKeanggotaan(grup.id, user.id)) throw new HttpError("ALREADY_MEMBER");

  // Satu transaksi: permintaan dan notifikasinya tersimpan bersama (api-contract bagian 14).
  const permintaanId = await sequelize.transaction(async (transaction) => {
    // on conflict pada unique index parsial grup_permintaan_pending_uniq: tidak ada baris baru
    // berarti masih ada permintaan pending (aman juga jika dua request datang bersamaan).
    const baris = await sequelize.query<{ id: string }>(
      `insert into grup_permintaan (grup_id, profile_id, pesan)
       values ($1, $2, $3)
       on conflict (grup_id, profile_id) where status = 'pending' do nothing
       returning id`,
      { bind: [grup.id, user.id, body.pesan], type: QueryTypes.SELECT, transaction },
    );
    const idBaru = baris[0]?.id;
    if (!idBaru) throw new HttpError("REQUEST_ALREADY_PENDING");

    // Data notifikasi: Owner sebagai penerima, nama Grup, dan username pemohon untuk teksnya.
    const [info] = await sequelize.query<{ owner_id: string; nama: string; username: string }>(
      `select g.owner_id, g.nama, p.username
         from grup g, profiles p
        where g.id = $1 and p.id = $2`,
      { bind: [grup.id, user.id], type: QueryTypes.SELECT, transaction },
    );
    if (info) {
      await kirimNotifikasiGrup(
        {
          penerimaIds: [info.owner_id],
          aktorId: user.id,
          notifikasi: {
            jenis: "permintaan_gabung",
            data: { grupId: grup.id, grupNama: info.nama, pemohonUsername: info.username },
          },
        },
        transaction,
      );
    }
    return idBaru;
  });

  return ok(await ambilPermintaan(permintaanId), 201);
});

/**
 * GET /api/groups/:id/requests?status=pending — daftar permintaan gabung.
 * Izin: hanya Owner. `status` default `pending`.
 * @returns `Permintaan[]`.
 * @throws 400 VALIDATION_FAILED, 403 NOT_GROUP_MEMBER / NOT_GROUP_OWNER.
 */
export const GET = handle(async (req: Request, ctx: Konteks) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await wajibOwner(id, user.id);

  const hasil = StatusPermintaan.safeParse(new URL(req.url).searchParams.get("status") ?? "pending");
  if (!hasil.success) {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { status: "Harus pending, diterima, atau ditolak" });
  }
  return ok(await daftarPermintaan(id, hasil.data));
});

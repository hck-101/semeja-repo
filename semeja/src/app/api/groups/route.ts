// Route Handler `/api/groups` (Dev 2): buat Grup baru, daftar Grup yang saya ikuti, dan Temukan Grup.
import { QueryTypes } from "sequelize";
import { BuatGrupBody, TemukanGrupQuery } from "@/contracts";
import { handle, HttpError, ok, parseBody, parseQuery, requireUser } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { ambilGrupDetail, buatInviteCode, daftarGrupSaya, temukanGrup } from "@/lib/grup";

/** Berapa kali mencoba ulang jika kode undangan acak kebetulan sudah dipakai Grup lain. */
const MAKS_COBA_KODE = 5;

/**
 * POST /api/groups — buat Grup baru.
 * Izin: login. Body: `BuatGrupBody`.
 * Pembuat menjadi Owner dan otomatis masuk `grup_anggota` dengan peran `owner` (PRD US-04).
 * @returns 201 `GrupDetail`.
 * @throws 400 VALIDATION_FAILED, 401, 403 PROFILE_INCOMPLETE.
 */
export const POST = handle(async (req: Request) => {
  const user = await requireUser(req);
  const body = await parseBody(req, BuatGrupBody);

  // Satu transaksi: Grup tanpa baris Owner di grup_anggota akan membuat cek izin Owner gagal.
  const grupId = await sequelize.transaction(async (transaction) => {
    for (let coba = 0; coba < MAKS_COBA_KODE; coba++) {
      // on conflict pada invite_code: kalau kode bentrok, tidak ada baris yang dibuat dan kita coba kode lain.
      const baris = await sequelize.query<{ id: string }>(
        `insert into grup (owner_id, nama, deskripsi, foto_path, visibilitas, invite_code)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (invite_code) do nothing
         returning id`,
        {
          bind: [user.id, body.nama, body.deskripsi ?? null, body.fotoPath ?? null, body.visibilitas, buatInviteCode()],
          type: QueryTypes.SELECT,
          transaction,
        },
      );
      const id = baris[0]?.id;
      if (!id) continue;

      await sequelize.query(
        "insert into grup_anggota (grup_id, profile_id, peran) values ($1, $2, 'owner')",
        { bind: [id, user.id], transaction },
      );
      return id;
    }
    throw new HttpError("INTERNAL", "Gagal membuat kode undangan");
  });

  return ok(await ambilGrupDetail(grupId, user.id), 201);
});

/**
 * GET /api/groups — dua mode, dipilih lewat query:
 * - `?mine=1` — Grup yang saya ikuti → `GrupRingkas[]`.
 * - `?discover=1&q=` — Grup yang belum saya ikuti (publik & privat), opsional dicari per nama → `GrupTemuan[]`.
 * Izin: login.
 * @throws 400 VALIDATION_FAILED jika tidak ada `mine=1` maupun `discover=1`, atau `q` lebih dari 60 karakter.
 */
export const GET = handle(async (req: Request) => {
  const user = await requireUser(req);
  const params = new URL(req.url).searchParams;

  if (params.get("mine") === "1") return ok(await daftarGrupSaya(user.id));
  if (params.get("discover") === "1") {
    const { q } = parseQuery(req, TemukanGrupQuery);
    return ok(await temukanGrup(user.id, q));
  }
  // Daftar semua Grup tanpa filter sengaja tidak disediakan: selalu lewat salah satu mode di atas.
  throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { query: "Gunakan mine=1 atau discover=1" });
});

import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { z } from "zod";
import {
  BedahSoalItem,
  BukaJawabanRespons,
  Pemantik,
  type BedahSoalItemInput,
  type PemantikInput,
} from "@/contracts/bedah-diskusi";
import { AktivitasRundown, StatusSegmen } from "@/contracts/enums";
import { HttpError } from "@/lib/api";
import { sequelize } from "@/lib/db";
import { siarkanKeMeja } from "@/lib/realtime";

/** "host" = Host/co-host (jawaban selalu terlihat); "peserta" = jawaban hanya untuk soal yang sudah dibuka. */
export type PeranKonten = "host" | "peserta";

type Replacements = Record<string, string | number | boolean | string[] | null>;

async function pilih<T extends z.ZodType>(
  sql: string,
  schema: T,
  replacements: Replacements,
  transaction?: Transaction,
): Promise<z.output<T>[]> {
  const rows = await sequelize.query(sql, { replacements, transaction, type: QueryTypes.SELECT });
  return z.array(schema).parse(rows);
}

// ---------- Bedah soal ----------

/** Jawaban yang belum dibuka dikosongkan di SQL, jadi tidak pernah keluar dari database untuk peserta. */
export async function ambilBedahSoal(
  segmenId: string,
  peran: PeranKonten,
  transaction?: Transaction,
): Promise<BedahSoalItem[]> {
  return pilih(
    `SELECT id, urutan, soal,
       CASE WHEN :lihatSemua OR dibuka_at IS NOT NULL THEN jawaban END AS jawaban,
       dibuka_at IS NOT NULL AS dibuka
     FROM bedah_soal_item
     WHERE segmen_id = :segmenId
     ORDER BY urutan`,
    BedahSoalItem,
    { segmenId, lihatSemua: peran === "host" },
    transaction,
  );
}

/**
 * Mengganti semua soal segmen. Dipanggil dari PUT konten (Dev 5) di dalam transaksinya, setelah cek Host,
 * cek aktivitas segmen, dan kontenTerkunci(). Status "dibuka" ikut hilang karena konten baru selalu tertutup.
 */
export async function gantiBedahSoal(
  segmenId: string,
  item: BedahSoalItemInput[],
  transaction: Transaction,
): Promise<void> {
  await sequelize.query("DELETE FROM bedah_soal_item WHERE segmen_id = :segmenId", {
    replacements: { segmenId },
    transaction,
  });
  if (item.length === 0) return;

  await sequelize.query(
    `INSERT INTO bedah_soal_item (segmen_id, urutan, soal, jawaban)
     SELECT CAST(:segmenId AS uuid), baris.urutan, baris.soal, baris.jawaban
     FROM unnest(ARRAY[:soal]::text[], ARRAY[:jawaban]::text[]) WITH ORDINALITY AS baris(soal, jawaban, urutan)`,
    {
      replacements: { segmenId, soal: item.map((i) => i.soal), jawaban: item.map((i) => i.jawaban) },
      transaction,
    },
  );
}

const ItemUntukDibuka = z.object({
  id: z.string().uuid(),
  urutan: z.number().int(),
  soal: z.string(),
  jawaban: z.string(),
  aktivitas: AktivitasRundown,
  segmen_status: StatusSegmen,
  meja_id: z.string().uuid(),
  host_id: z.string().uuid(),
  cohost_id: z.string().uuid().nullable(),
});

/**
 * POST /api/segmen/:segmenId/bedah-soal/:itemId/buka. Aman dipanggil berulang: dibuka_at tidak ditimpa,
 * tetapi event tetap disiarkan lagi supaya peserta yang tertinggal event pertama ikut melihat jawabannya.
 */
export async function bukaJawaban(segmenId: string, itemId: string, userId: string): Promise<BukaJawabanRespons> {
  const [item] = await pilih(
    `SELECT i.id, i.urutan, i.soal, i.jawaban, s.aktivitas, s.status AS segmen_status,
       m.id AS meja_id, m.host_id, m.cohost_id
     FROM bedah_soal_item i
     JOIN meja_segmen s ON s.id = i.segmen_id
     JOIN meja m ON m.id = s.meja_id
     WHERE i.id = :itemId AND i.segmen_id = :segmenId`,
    ItemUntukDibuka,
    { itemId, segmenId },
  );

  if (!item) throw new HttpError("NOT_FOUND", "Soal tidak ditemukan di segmen ini.");
  if (userId !== item.host_id && userId !== item.cohost_id) {
    throw new HttpError("NOT_MEJA_HOST", "Hanya pemandu atau pendamping pemandu yang dapat membuka jawaban.");
  }
  if (item.aktivitas !== "bedah_soal") throw new HttpError("SEGMENT_TYPE_MISMATCH", "Segmen ini bukan Bedah soal.");
  if (item.segmen_status !== "berjalan") {
    throw new HttpError("SEGMENT_NOT_RUNNING", "Jawaban hanya dapat dibuka saat segmen Bedah soal sedang berjalan.");
  }

  await sequelize.query("UPDATE bedah_soal_item SET dibuka_at = coalesce(dibuka_at, now()) WHERE id = :itemId", {
    replacements: { itemId },
  });
  await siarkanKeMeja(item.meja_id, { tipe: "jawaban_dibuka", segmenId, itemId, jawaban: item.jawaban });

  return BukaJawabanRespons.parse({
    id: item.id,
    urutan: item.urutan,
    soal: item.soal,
    jawaban: item.jawaban,
    dibuka: true,
  });
}

// ---------- Diskusi ----------

export async function ambilPemantik(segmenId: string, transaction?: Transaction): Promise<Pemantik[]> {
  return pilih(
    "SELECT id, urutan, teks FROM diskusi_pemantik WHERE segmen_id = :segmenId ORDER BY urutan",
    Pemantik,
    { segmenId },
    transaction,
  );
}

/** Sama dengan gantiBedahSoal: dipanggil dari PUT konten (Dev 5) di dalam transaksinya. */
export async function gantiPemantik(
  segmenId: string,
  pemantik: PemantikInput[],
  transaction: Transaction,
): Promise<void> {
  await sequelize.query("DELETE FROM diskusi_pemantik WHERE segmen_id = :segmenId", {
    replacements: { segmenId },
    transaction,
  });
  if (pemantik.length === 0) return;

  await sequelize.query(
    `INSERT INTO diskusi_pemantik (segmen_id, urutan, teks)
     SELECT CAST(:segmenId AS uuid), baris.urutan, baris.teks
     FROM unnest(ARRAY[:teks]::text[]) WITH ORDINALITY AS baris(teks, urutan)`,
    { replacements: { segmenId, teks: pemantik.map((p) => p.teks) }, transaction },
  );
}

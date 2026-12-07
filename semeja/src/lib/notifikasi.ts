import "server-only";
import { QueryTypes, type Transaction } from "sequelize";
import { z } from "zod";
import { Id, Timestamp } from "@/contracts/common";
import { JenisNotifikasi } from "@/contracts/enums";
import { DataNotifikasi, Notifikasi } from "@/contracts/moderasi";
import { sequelize } from "@/lib/db";
import { teksNotifikasi } from "@/lib/notifikasi-teks";

const UKURAN_HALAMAN = 20;

export class NotifikasiError extends Error {
  constructor(message: string, readonly code: "VALIDATION_FAILED" | "INTERNAL" = "INTERNAL") {
    super(message);
    this.name = "NotifikasiError";
  }
}

const NotifikasiRow = z.object({
  id: Id,
  jenis: z.string(),
  data: z.unknown(),
  dibaca: z.boolean(),
  created_at: z.date(),
});
type NotifikasiRow = z.infer<typeof NotifikasiRow>;

const IsiCursor = z.object({ t: Timestamp, id: Id });

function buatCursor(row: NotifikasiRow): string {
  return Buffer.from(JSON.stringify({ t: row.created_at.toISOString(), id: row.id })).toString("base64url");
}

function bacaCursor(cursor: string): z.infer<typeof IsiCursor> {
  let isi: unknown;
  try {
    isi = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw new NotifikasiError("Cursor notifikasi tidak valid.", "VALIDATION_FAILED");
  }
  const parsed = IsiCursor.safeParse(isi);
  if (!parsed.success) throw new NotifikasiError("Cursor notifikasi tidak valid.", "VALIDATION_FAILED");
  return parsed.data;
}

async function query<T extends z.ZodType>(
  sql: string,
  schema: T,
  replacements: Record<string, unknown>,
  transaction?: Transaction,
): Promise<z.output<T>[]> {
  let rows: unknown;
  try {
    rows = await sequelize.query(sql, { replacements, type: QueryTypes.SELECT, transaction });
  } catch {
    throw new NotifikasiError("Data notifikasi gagal diproses di database.");
  }
  const parsed = z.array(schema).safeParse(rows);
  if (!parsed.success) throw new NotifikasiError("Data notifikasi di database tidak sesuai kontrak.");
  return parsed.data;
}

/**
 * Data lama yang tidak lolos skema tetap ditampilkan dengan teks umum supaya satu baris rusak
 * tidak membuat seluruh daftar gagal dimuat. Jenis di luar enum dilewati karena tidak bisa dikirim sesuai kontrak.
 */
function keKontrak(row: NotifikasiRow): Notifikasi | null {
  const jenis = JenisNotifikasi.safeParse(row.jenis);
  if (!jenis.success) return null;

  const isi = DataNotifikasi.safeParse({ jenis: row.jenis, data: row.data });
  const teks = isi.success
    ? teksNotifikasi(isi.data)
    : { judul: "Notifikasi", isi: "Detailnya tidak tersedia lagi.", tautan: "/" };

  return {
    id: row.id,
    jenis: jenis.data,
    ...teks,
    dibaca: row.dibaca,
    dibuatAt: row.created_at.toISOString(),
  };
}

const IdRow = z.object({ id: Id });

/**
 * Kirim satu jenis notifikasi ke banyak penerima. Panggil di dalam transaksi route pemicu supaya notifikasi
 * ikut batal jika aksi utamanya gagal. Jika aktorId diisi, pelaku aksi dan penerima yang saling memblokir
 * dengannya tidak dikirimi (US-14). Id yang bukan profil terdaftar diabaikan. Mengembalikan jumlah yang terkirim.
 */
export async function kirimNotifikasi(
  input: { penerimaIds: string[]; aktorId?: string; notifikasi: DataNotifikasi },
  transaction?: Transaction,
): Promise<number> {
  const notifikasi = DataNotifikasi.parse(input.notifikasi);
  const penerimaIds = [...new Set(z.array(Id).parse(input.penerimaIds))];
  if (penerimaIds.length === 0) return 0;
  const aktorId = input.aktorId === undefined ? null : Id.parse(input.aktorId);

  const rows = await query(
    `INSERT INTO notifikasi (profile_id, jenis, data)
    SELECT p.id, :jenis, CAST(:data AS jsonb)
    FROM profiles p
    WHERE p.id IN (:penerimaIds)
      AND (
        CAST(:aktorId AS uuid) IS NULL
        OR (
          p.id <> CAST(:aktorId AS uuid)
          AND NOT EXISTS (
            SELECT 1 FROM blokir b
            WHERE (b.pemblokir_id = p.id AND b.diblokir_id = CAST(:aktorId AS uuid))
               OR (b.pemblokir_id = CAST(:aktorId AS uuid) AND b.diblokir_id = p.id)
          )
        )
      )
    RETURNING id`,
    IdRow,
    { jenis: notifikasi.jenis, data: JSON.stringify(notifikasi.data), penerimaIds, aktorId },
    transaction,
  );
  return rows.length;
}

export async function daftarNotifikasi(
  profileId: string,
  cursor: string | undefined,
): Promise<{ data: Notifikasi[]; nextCursor: string | null }> {
  const posisi = cursor ? bacaCursor(cursor) : null;
  const rows = await query(
    `SELECT id, jenis, data, dibaca, created_at
    FROM notifikasi
    WHERE profile_id = :profileId
      AND (
        CAST(:cursorAt AS timestamptz) IS NULL
        OR (created_at, id) < (CAST(:cursorAt AS timestamptz), CAST(:cursorId AS uuid))
      )
    ORDER BY created_at DESC, id DESC
    LIMIT :limit`,
    NotifikasiRow,
    { profileId, cursorAt: posisi?.t ?? null, cursorId: posisi?.id ?? null, limit: UKURAN_HALAMAN + 1 },
  );

  const halaman = rows.slice(0, UKURAN_HALAMAN);
  const terakhir = halaman.at(-1);
  return {
    data: halaman.flatMap((row) => keKontrak(row) ?? []),
    nextCursor: rows.length > UKURAN_HALAMAN && terakhir ? buatCursor(terakhir) : null,
  };
}

/** Hanya notifikasi milik pengguna sendiri yang ditandai; id milik orang lain diabaikan tanpa error. */
export async function tandaiDibaca(profileId: string, ids: string[]): Promise<number> {
  const rows = await query(
    `UPDATE notifikasi SET dibaca = true
    WHERE profile_id = :profileId AND id IN (:ids) AND NOT dibaca
    RETURNING id`,
    IdRow,
    { profileId, ids: [...new Set(ids)] },
  );
  return rows.length;
}

export async function jumlahBelumDibaca(profileId: string): Promise<number> {
  const [row] = await query(
    "SELECT count(*)::int AS jumlah FROM notifikasi WHERE profile_id = :profileId AND NOT dibaca",
    z.object({ jumlah: z.number().int().nonnegative() }),
    { profileId },
  );
  return row?.jumlah ?? 0;
}

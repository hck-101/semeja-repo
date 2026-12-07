// Materi Meja: item Rak Grup yang dilampirkan Host (tabel meja_materi & rak_item milik Dev 2)
import "server-only";
import type { Transaction } from "sequelize";
import type { RakItemRingkas } from "@/contracts";
import { db, polos } from "@/db";
import { HttpError } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase-admin";

const BUCKET_RAK = "rak"; // samakan dengan nama bucket Storage Rak dari Dev 2
const UMUR_URL_DETIK = 60 * 60;

type RakRow = { id: string; jenis: "link" | "file"; judul: string; url: string | null; storage_path: string | null; mime: string | null };

// Semua id harus item Rak dari Grup yang sama dengan Meja
export async function cekMateri(grupId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const unik = [...new Set(ids)];
  const jumlah = await db().RakItem.count({ where: { grup_id: grupId, id: unik } });
  if (jumlah !== unik.length) {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { materiRakIds: "Materi harus dari Rak Grup ini" });
  }
}

// Ganti seluruh daftar materi (dipanggil di dalam transaksi Buka/Ubah Meja)
export async function gantiMateri(mejaId: string, ids: string[], transaction: Transaction): Promise<void> {
  const { MejaMateri } = db();
  await MejaMateri.destroy({ where: { meja_id: mejaId }, transaction });
  const baris = [...new Set(ids)].map((rak_item_id, i) => ({ meja_id: mejaId, rak_item_id, urutan: i + 1 }));
  if (baris.length > 0) await MejaMateri.bulkCreate(baris, { transaction });
}

// Materi untuk MejaDetail; file diberi signed URL berumur pendek dari Supabase Storage
export async function ambilMateri(mejaId: string): Promise<RakItemRingkas[]> {
  const { MejaMateri } = db();
  const hasil = await MejaMateri.findAll({ where: { meja_id: mejaId }, include: [{ association: "rak" }], order: [["urutan", "ASC"]] });
  const items = hasil.map((h) => polos<{ rak: RakRow }>(h).rak);

  const paths = items.flatMap((r) => (r.jenis === "file" && r.storage_path ? [r.storage_path] : []));
  const urlPerPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await supabaseAdmin.storage.from(BUCKET_RAK).createSignedUrls(paths, UMUR_URL_DETIK);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urlPerPath.set(s.path, s.signedUrl);
  }

  return items.map((r) => ({
    id: r.id,
    jenis: r.jenis,
    judul: r.judul,
    url: r.url,
    fileUrl: r.storage_path ? (urlPerPath.get(r.storage_path) ?? null) : null,
    mime: r.mime,
  }));
}

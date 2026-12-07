// Materi Meja: item Rak Grup yang dilampirkan Host (tabel meja_materi & rak_item milik Dev 2)
import "server-only";
import type { RakItemRingkas } from "@/contracts";
import { HttpError } from "@/lib/api";
import { supabaseAdmin as db } from "@/lib/supabase-admin";

const BUCKET_RAK = "rak"; // samakan dengan nama bucket Storage Rak dari Dev 2
const UMUR_URL_DETIK = 60 * 60;

type RakRow = { id: string; jenis: "link" | "file"; judul: string; url: string | null; storage_path: string | null; mime: string | null };

// Semua id harus item Rak dari Grup yang sama dengan Meja
export async function cekMateri(grupId: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const unik = [...new Set(ids)];
  const { data, error } = await db.from("rak_item").select("id").eq("grup_id", grupId).in("id", unik);
  if (error) throw error;
  if (data.length !== unik.length) {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { materiRakIds: "Materi harus dari Rak Grup ini" });
  }
}

// Ganti seluruh daftar materi; jika insert gagal, daftar lama dikembalikan
export async function gantiMateri(mejaId: string, ids: string[]): Promise<void> {
  const { data: lama } = await db.from("meja_materi").select("meja_id, rak_item_id, urutan").eq("meja_id", mejaId);
  await db.from("meja_materi").delete().eq("meja_id", mejaId);
  if (ids.length === 0) return;
  const baris = [...new Set(ids)].map((rak_item_id, i) => ({ meja_id: mejaId, rak_item_id, urutan: i + 1 }));
  const { error } = await db.from("meja_materi").insert(baris);
  if (error) {
    if (lama?.length) await db.from("meja_materi").insert(lama);
    throw error;
  }
}

// Materi untuk MejaDetail; file diberi signed URL berumur pendek
export async function ambilMateri(mejaId: string): Promise<RakItemRingkas[]> {
  const { data, error } = await db
    .from("meja_materi")
    .select("urutan, rak:rak_item ( id, jenis, judul, url, storage_path, mime )")
    .eq("meja_id", mejaId)
    .order("urutan");
  if (error) throw error;
  const items = (data as unknown as { rak: RakRow }[]).map((d) => d.rak);

  const paths = items.flatMap((r) => (r.jenis === "file" && r.storage_path ? [r.storage_path] : []));
  const urlPerPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: signed } = await db.storage.from(BUCKET_RAK).createSignedUrls(paths, UMUR_URL_DETIK);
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

// Menyusun MejaDetail (GET /api/meja/:id dan respons Buka Meja) dari meja + tabel terkait
import "server-only";
import { Id, type KeanggotaanSaya, type LokasiMeja, type MejaDetail, type RakItemRingkas, type VisibilitasGrup } from "@/contracts";
import { HttpError } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { ambilKeanggotaan, diblokirOleh } from "./akses";
import { keLatLng } from "./geo";
import { hitungJumlahKonten } from "./konten";
import { ambilMateri } from "./materi";
import { aktivitasSekarang, isoUtc, isoUtcAtauNull, keDaftarSegmen, keJamMeja, keSayaDiMeja } from "./mapper";
import type { MejaRow, PesertaRow, SegmenRow } from "./rows";

type ProfilRow = { id: string; username: string; nama: string };

type TempatRow = {
  id: string;
  external_place_id: string;
  nama: string;
  alamat: string;
  lokasi: unknown;
  tipe_utama: string | null;
  is_publik: boolean;
  kecamatan: string;
  kecamatan_pusat: unknown;
};

// Satu baris meja beserta relasinya, hasil query SELECT_MEJA
export type MejaGabungan = MejaRow & {
  grup: { id: string; nama: string; visibilitas: VisibilitasGrup };
  tempat: TempatRow;
  host: ProfilRow;
  cohost: ProfilRow | null;
  segmen: SegmenRow[];
  peserta: (PesertaRow & { profil: ProfilRow })[];
};

// Nama FK ditulis eksplisit karena meja punya dua relasi ke profiles dan dua relasi dengan meja_segmen
const SELECT_MEJA = `
  *,
  grup:grup!meja_grup_id_fkey ( id, nama, visibilitas ),
  tempat:tempat!meja_tempat_id_fkey ( id, external_place_id, nama, alamat, lokasi, tipe_utama, is_publik, kecamatan, kecamatan_pusat ),
  host:profiles!meja_host_id_fkey ( id, username, nama ),
  cohost:profiles!meja_cohost_id_fkey ( id, username, nama ),
  segmen:meja_segmen!meja_segmen_meja_id_fkey ( * ),
  peserta:meja_peserta ( *, profil:profiles ( id, username, nama ) )
`;

// Ambil satu Meja lengkap dari database; 404 jika tidak ada atau Host memblokir saya
export async function ambilMejaGabungan(mejaId: string, userId: string): Promise<MejaGabungan> {
  if (!Id.safeParse(mejaId).success) throw new HttpError("NOT_FOUND");

  const { data, error } = await supabaseAdmin.from("meja").select(SELECT_MEJA).eq("id", mejaId).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError("NOT_FOUND");

  const meja = data as unknown as MejaGabungan;
  if (meja.host_id !== userId && (await diblokirOleh(meja.host_id, userId))) throw new HttpError("BLOCKED");
  return meja;
}

// Versi siap kirim ke klien
export async function ambilMejaDetail(mejaId: string, userId: string): Promise<MejaDetail> {
  const meja = await ambilMejaGabungan(mejaId, userId);
  const keanggotaan = await ambilKeanggotaan(meja.grup_id, userId);
  const [materi, jumlahKonten] = await Promise.all([
    keanggotaan.isAnggota ? ambilMateri(meja.id) : Promise.resolve([]),
    hitungJumlahKonten(meja.segmen),
  ]);
  return susunMejaDetail(meja, userId, keanggotaan, new Date(), { materi, jumlahKonten });
}

type Lampiran = { materi: RakItemRingkas[]; jumlahKonten: Map<string, number> };

// Fungsi murni: memilih apa yang boleh dilihat user ini (lokasi persis/area, patokan, daftar peserta)
export function susunMejaDetail(meja: MejaGabungan, userId: string, keanggotaan: KeanggotaanSaya, now: Date, lampiran: Lampiran): MejaDetail {
  const pesertaSaya = meja.peserta.find((p) => p.profile_id === userId) ?? null;
  const saya = keSayaDiMeja(meja, userId, pesertaSaya);
  const isPengelola = saya.isHost || saya.isCohost;
  const lihatPersis = meja.grup.visibilitas === "publik" || keanggotaan.isAnggota || isPengelola;
  const lihatPeserta = saya.sudahGabung || isPengelola;

  return {
    id: meja.id,
    grup: meja.grup,
    mapel: meja.mapel,
    topik: meja.topik,
    mulaiRencana: isoUtc(meja.mulai_rencana),
    selesaiRencana: isoUtc(meja.selesai_rencana),
    status: meja.status,
    aktivitasSekarang: aktivitasSekarang(meja, meja.segmen),
    jumlahGabung: meja.peserta.length,
    jumlahHadir: meja.peserta.filter((p) => p.checkin_at).length,
    aktifTerakhirAt: aktifTerakhir(meja),
    lokasi: lihatPersis ? lokasiPersis(meja.tempat) : lokasiArea(meja.tempat),
    host: meja.host,
    cohost: meja.cohost,
    patokanTeks: lihatPersis ? meja.patokan_teks : null,
    patokanFotoUrl: null, // foto patokan menyusul (Hari 6, Supabase Storage)
    suasana: meja.suasana,
    segmen: keDaftarSegmen(meja.mulai_rencana, meja.segmen, lampiran.jumlahKonten),
    materi: keanggotaan.isAnggota ? lampiran.materi : [],
    jam: keJamMeja(meja, now),
    saya,
    keanggotaan,
    peserta: lihatPeserta
      ? [...meja.peserta]
          .sort((a, b) => Date.parse(a.gabung_at) - Date.parse(b.gabung_at))
          .map((p) => ({ profil: p.profil, checkinAt: isoUtcAtauNull(p.checkin_at), pulangAt: isoUtcAtauNull(p.pulang_at) }))
      : null,
  };
}

// Lokasi lengkap: untuk Grup publik, anggota Grup privat, dan Host/co-host
function lokasiPersis(t: TempatRow): LokasiMeja {
  const lokasi = keLatLng(t.lokasi);
  if (!lokasi) throw new Error(`Koordinat tempat ${t.id} tidak terbaca`);
  return {
    tingkat: "persis",
    tempat: {
      id: t.id,
      placeId: t.external_place_id,
      nama: t.nama,
      alamat: t.alamat,
      lokasi,
      tipeUtama: t.tipe_utama,
      isPublik: t.is_publik,
      kecamatan: t.kecamatan,
    },
  };
}

// Lokasi samar untuk non-anggota Grup privat: hanya kecamatan dan titik tengahnya (ADR-0005)
function lokasiArea(t: TempatRow): LokasiMeja {
  const pusat = keLatLng(t.kecamatan_pusat);
  if (!pusat) throw new Error(`Pusat kecamatan tempat ${t.id} tidak terbaca`);
  return { tingkat: "area", area: { kecamatan: t.kecamatan, label: `Area ${t.kecamatan}`, pusat } };
}

// Kejadian terakhir di Meja (mulai, pindah segmen, check-in, pulang) untuk label "aktif X menit lalu"
function aktifTerakhir(meja: MejaGabungan): string | null {
  const waktu = [
    meja.jam_mulai_at,
    meja.istirahat_sejak,
    meja.selesai_at,
    ...meja.segmen.flatMap((s) => [s.mulai_at, s.selesai_at]),
    ...meja.peserta.flatMap((p) => [p.checkin_at, p.pulang_at]),
  ].filter((w): w is string => w !== null);
  if (waktu.length === 0) return null;
  return isoUtc(waktu.reduce((a, b) => (Date.parse(a) > Date.parse(b) ? a : b)));
}

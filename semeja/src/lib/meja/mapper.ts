// Penerjemah baris database (snake_case) <-> bentuk kontrak & clock.ts (camelCase)
import { AKTIVITAS_CHALLENGE } from "@/contracts";
import type { AktivitasRundown, JamMeja, Segmen, SegmenJam, SegmenRencana, SayaDiMeja, StatusJam } from "@/contracts";
import type { KolomJamMeja, KolomJamSegmen, MejaRow, PesertaRow, SegmenInsert, SegmenRow } from "./rows";

// ---------- Waktu ----------

// Waktu dari database bisa berformat "2026-12-13T06:00:00+00:00", kontrak (zod) hanya menerima "2026-12-13T06:00:00.000Z"
export function isoUtc(waktu: string): string {
  return new Date(waktu).toISOString();
}

export function isoUtcAtauNull(waktu: string | null): string | null {
  return waktu === null ? null : isoUtc(waktu);
}

// ---------- Jam Meja ----------

// Baris meja -> StatusJam untuk detikMeja() dan terapkanAksi()
export function keStatusJam(meja: MejaRow): StatusJam {
  return {
    status: meja.status,
    jamMulaiAt: isoUtcAtauNull(meja.jam_mulai_at),
    istirahatSejak: isoUtcAtauNull(meja.istirahat_sejak),
    totalIstirahatDetik: meja.total_istirahat_detik,
    selesaiAt: isoUtcAtauNull(meja.selesai_at),
    segmenAktifId: meja.segmen_aktif_id,
  };
}

// Baris meja -> JamMeja untuk respons API dan event realtime (plus serverNow untuk koreksi jam HP)
export function keJamMeja(meja: MejaRow, now: Date): JamMeja {
  return { ...keStatusJam(meja), serverNow: now.toISOString() };
}

// Hasil terapkanAksi() -> kolom yang di-update ke tabel meja
export function statusJamKeKolom(jam: StatusJam): KolomJamMeja {
  return {
    status: jam.status,
    jam_mulai_at: jam.jamMulaiAt,
    istirahat_sejak: jam.istirahatSejak,
    total_istirahat_detik: jam.totalIstirahatDetik,
    segmen_aktif_id: jam.segmenAktifId,
    selesai_at: jam.selesaiAt,
  };
}

// StatusJam -> JamMeja (dipakai setelah terapkanAksi, tanpa membaca ulang database)
export function statusJamKeJamMeja(jam: StatusJam, now: Date): JamMeja {
  return { ...jam, serverNow: now.toISOString() };
}

// ---------- Segmen ----------

// Urutkan baris segmen berdasarkan kolom urutan
function urutkan(rows: SegmenRow[]): SegmenRow[] {
  return [...rows].sort((a, b) => a.urutan - b.urutan);
}

// Baris segmen -> SegmenJam untuk clock.ts
export function keSegmenJam(row: SegmenRow): SegmenJam {
  return {
    id: row.id,
    urutan: row.urutan,
    aktivitas: row.aktivitas,
    durasiRencanaMenit: row.durasi_rencana_menit,
    status: row.status,
    mulaiAt: isoUtcAtauNull(row.mulai_at),
    selesaiAt: isoUtcAtauNull(row.selesai_at),
    jedaDetik: row.jeda_detik,
  };
}

export function keDaftarSegmenJam(rows: SegmenRow[]): SegmenJam[] {
  return urutkan(rows).map(keSegmenJam);
}

// Baris segmen -> Segmen untuk respons API; mulaiRencana tiap segmen = mulai Meja + durasi segmen sebelumnya
export function keDaftarSegmen(mulaiRencanaMeja: string, rows: SegmenRow[], jumlahKonten = new Map<string, number>()): Segmen[] {
  let menitBerjalan = 0;
  return urutkan(rows).map((row) => {
    const mulaiRencana = tambahMenit(mulaiRencanaMeja, menitBerjalan);
    menitBerjalan += row.durasi_rencana_menit;
    return {
      ...keSegmenJam(row),
      catatan: row.catatan,
      mulaiRencana,
      topik: row.topik,
      jumlahKonten: jumlahKonten.get(row.id) ?? 0,
      sumberKonten: row.sumber_konten,
      indeksTampil: row.indeks_tampil,
    };
  });
}

// Hasil terapkanAksi() -> kolom yang di-update ke tabel meja_segmen (satu objek per segmen)
export function segmenJamKeKolom(segmen: SegmenJam[]): KolomJamSegmen[] {
  return segmen.map((s) => ({
    id: s.id,
    status: s.status,
    mulai_at: s.mulaiAt,
    selesai_at: s.selesaiAt,
    jeda_detik: s.jedaDetik,
  }));
}

// Hanya segmen yang berubah, supaya server tidak meng-update semua baris setiap aksi
export function segmenBerubah(sebelum: SegmenJam[], sesudah: SegmenJam[]): SegmenJam[] {
  const lama = new Map(sebelum.map((s) => [s.id, s]));
  return sesudah.filter((s) => {
    const l = lama.get(s.id);
    return !l || l.status !== s.status || l.mulaiAt !== s.mulaiAt || l.selesaiAt !== s.selesaiAt || l.jedaDetik !== s.jedaDetik;
  });
}

// Rundown dari form (SegmenRencana[]) -> baris insert meja_segmen, urutan mulai dari urutanAwal
export function segmenRencanaKeBaris(mejaId: string, segmen: SegmenRencana[], urutanAwal = 1): SegmenInsert[] {
  return segmen.map((s, i) => ({
    meja_id: mejaId,
    urutan: urutanAwal + i,
    aktivitas: s.aktivitas,
    catatan: s.catatan ?? null,
    durasi_rencana_menit: s.durasiRencanaMenit,
    topik: adalahChallenge(s.aktivitas) ? (s.topik ?? null) : null,
  }));
}

// Hanya segmen Challenge yang punya topik dan konten (ADR-0015)
export function adalahChallenge(aktivitas: AktivitasRundown): boolean {
  return (AKTIVITAS_CHALLENGE as readonly string[]).includes(aktivitas);
}

// Aktivitas segmen yang sedang berjalan, untuk label "Sekarang: Quiz" di peta/daftar
export function aktivitasSekarang(meja: MejaRow, rows: SegmenRow[]): AktivitasRundown | null {
  return rows.find((r) => r.id === meja.segmen_aktif_id)?.aktivitas ?? null;
}

// ---------- Rencana waktu ----------

function tambahMenit(iso: string, menit: number): string {
  return new Date(Date.parse(iso) + menit * 60_000).toISOString();
}

// selesai_rencana = mulai_rencana + total durasi semua segmen
export function hitungSelesaiRencana(mulaiRencana: string, segmen: { durasiRencanaMenit: number }[]): string {
  const total = segmen.reduce((n, s) => n + s.durasiRencanaMenit, 0);
  return tambahMenit(mulaiRencana, total);
}

// ---------- Peserta ----------

// Status saya terhadap Meja ini; peserta = baris meja_peserta milik saya (null jika belum gabung)
export function keSayaDiMeja(meja: MejaRow, userId: string, peserta: PesertaRow | null): SayaDiMeja {
  return {
    isHost: meja.host_id === userId,
    isCohost: meja.cohost_id === userId,
    sudahGabung: peserta !== null,
    checkinAt: isoUtcAtauNull(peserta?.checkin_at ?? null),
    pulangAt: isoUtcAtauNull(peserta?.pulang_at ?? null),
    mejaDetikSaatCheckin: peserta?.meja_detik_saat_checkin ?? null,
  };
}

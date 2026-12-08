/**
 * Perhitungan jam Meja dan segmen (ADR-0004, ADR-0010). Dipakai SAMA PERSIS di server dan klien
 * supaya angka di layar Host, layar peserta, statistik, leaderboard, dan review selalu cocok.
 * Fungsi murni: tidak ada akses database atau Date.now() tersembunyi.
 */
import type { AksiJamMeja, AktivitasRundown, StatusMeja, StatusSegmen } from "./enums";

export type StatusJam = {
  status: StatusMeja;
  jamMulaiAt: string | null;
  istirahatSejak: string | null;
  totalIstirahatDetik: number;
  selesaiAt: string | null;
  segmenAktifId: string | null;
};

export type SegmenJam = {
  id: string;
  urutan: number;
  aktivitas: AktivitasRundown;
  durasiRencanaMenit: number;
  status: StatusSegmen;
  mulaiAt: string | null;
  selesaiAt: string | null;
  jedaDetik: number;
};

const detik = (iso: string) => Math.floor(Date.parse(iso) / 1000);
const detikNow = (now: Date) => Math.floor(now.getTime() / 1000);

// ---------- Jam Meja ----------

/** Detik BELAJAR Meja (tanpa segmen istirahat dan jeda) sampai `now`. 0 jika belum dimulai. */
export function detikMeja(jam: StatusJam, now: Date): number {
  if (!jam.jamMulaiAt) return 0;
  const akhir = jam.selesaiAt ? detik(jam.selesaiAt) : detikNow(now);
  const istirahatBerjalan = jam.istirahatSejak ? Math.max(0, akhir - detik(jam.istirahatSejak)) : 0;
  return Math.max(0, akhir - detik(jam.jamMulaiAt) - jam.totalIstirahatDetik - istirahatBerjalan);
}

/**
 * Detik belajar satu peserta.
 * `mejaDetikSaatCheckin` = detikMeja() saat peserta check-in (disimpan server di meja_peserta).
 * `mejaDetikSaatPulang` = detikMeja() saat Pulang duluan; null jika belum pulang.
 */
export function detikPeserta(
  jam: StatusJam,
  mejaDetikSaatCheckin: number,
  mejaDetikSaatPulang: number | null,
  now: Date,
): number {
  const akhir = mejaDetikSaatPulang ?? detikMeja(jam, now);
  return Math.max(0, akhir - mejaDetikSaatCheckin);
}

// ---------- Segmen ----------

/** Realita satu segmen dalam detik (jam dinding dikurangi jeda di dalamnya). Null jika belum mulai atau dilewati. */
export function detikSegmen(seg: SegmenJam, jam: StatusJam, now: Date): number | null {
  if (!seg.mulaiAt || seg.status === "dilewati") return null;
  const akhir = seg.selesaiAt ? detik(seg.selesaiAt) : detikNow(now);
  const jedaBerjalan =
    seg.status === "berjalan" && jam.status === "jeda" && jam.istirahatSejak
      ? Math.max(0, akhir - detik(jam.istirahatSejak))
      : 0;
  return Math.max(0, akhir - detik(seg.mulaiAt) - seg.jedaDetik - jedaBerjalan);
}

/** Segmen berikutnya yang akan dijalankan (status menunggu, tidak dilewati), atau null. */
export function segmenBerikutnya(segmen: SegmenJam[], aktifId: string | null): SegmenJam | null {
  const urut = [...segmen].sort((a, b) => a.urutan - b.urutan);
  const aktif = urut.find((s) => s.id === aktifId);
  const batas = aktif ? aktif.urutan : -Infinity;
  return urut.find((s) => s.urutan > batas && s.status === "menunggu") ?? null;
}

/** true jika segmen sudah melewati rencananya (untuk warna merah "34 m / rencana 30 m"). */
export function segmenMolor(seg: SegmenJam, jam: StatusJam, now: Date): boolean {
  const d = detikSegmen(seg, jam, now);
  return d !== null && d > seg.durasiRencanaMenit * 60;
}

// ---------- Aksi Host ----------

/** Aksi yang sah untuk tiap status. Di luar ini server menjawab INVALID_CLOCK_TRANSITION. */
export const AKSI_SAH: Record<StatusMeja, readonly AksiJamMeja[]> = {
  terjadwal: ["mulai"],
  berlangsung: ["berikutnya", "jeda", "selesai"],
  istirahat: ["berikutnya", "selesai"], // sedang segmen istirahat; jeda tidak perlu
  jeda: ["lanjut", "selesai"],
  selesai: [],
  dibatalkan: [],
};

export type HasilAksi = { jam: StatusJam; segmen: SegmenJam[] };

/**
 * Status jam dan segmen baru setelah aksi Host. Server menyimpan hasil ini lalu menyiarkannya.
 * Melempar Error("INVALID_CLOCK_TRANSITION") jika aksi tidak sah.
 */
export function terapkanAksi(jam: StatusJam, segmen: SegmenJam[], aksi: AksiJamMeja, now: Date): HasilAksi {
  if (!AKSI_SAH[jam.status].includes(aksi)) throw new Error("INVALID_CLOCK_TRANSITION");

  const nowIso = now.toISOString();
  const lamaIstirahat = () => (jam.istirahatSejak ? Math.max(0, detikNow(now) - detik(jam.istirahatSejak)) : 0);
  const salin = segmen.map((s) => ({ ...s }));
  const aktif = salin.find((s) => s.id === jam.segmenAktifId) ?? null;

  /** Tutup segmen aktif, buka `next` (atau selesaikan Meja jika null). */
  const pindahKe = (next: SegmenJam | null, totalIstirahat: number): HasilAksi => {
    if (aktif) {
      aktif.status = "selesai";
      aktif.selesaiAt = nowIso;
    }
    if (!next) {
      return {
        jam: { ...jam, status: "selesai", istirahatSejak: null, totalIstirahatDetik: totalIstirahat, selesaiAt: nowIso, segmenAktifId: null },
        segmen: salin,
      };
    }
    const target = salin.find((s) => s.id === next.id)!;
    target.status = "berjalan";
    target.mulaiAt = nowIso;
    const istirahat = target.aktivitas === "istirahat";
    return {
      jam: {
        ...jam,
        status: istirahat ? "istirahat" : "berlangsung",
        jamMulaiAt: jam.jamMulaiAt ?? nowIso,
        istirahatSejak: istirahat ? nowIso : null,
        totalIstirahatDetik: totalIstirahat,
        segmenAktifId: target.id,
      },
      segmen: salin,
    };
  };

  switch (aksi) {
    case "mulai":
      return pindahKe(segmenBerikutnya(salin, null), jam.totalIstirahatDetik);
    case "berikutnya":
      // keluar dari segmen istirahat → waktu istirahatnya ditambahkan ke total
      return pindahKe(segmenBerikutnya(salin, jam.segmenAktifId), jam.totalIstirahatDetik + lamaIstirahat());
    case "jeda":
      return { jam: { ...jam, status: "jeda", istirahatSejak: nowIso }, segmen: salin };
    case "lanjut": {
      const lama = lamaIstirahat();
      if (aktif) aktif.jedaDetik += lama;
      return {
        jam: { ...jam, status: "berlangsung", istirahatSejak: null, totalIstirahatDetik: jam.totalIstirahatDetik + lama },
        segmen: salin,
      };
    }
    case "selesai": {
      const lama = lamaIstirahat();
      if (aktif && jam.status === "jeda") aktif.jedaDetik += lama;
      return pindahKe(null, jam.totalIstirahatDetik + lama);
    }
    default:
      throw new Error("INVALID_CLOCK_TRANSITION");
  }
}

/** Format "1 j 40 m" untuk tampilan; di bawah semenit "< 1 m", bukan "0 m". */
export function formatDurasi(totalDetik: number): string {
  if (totalDetik > 0 && totalDetik < 60) return "< 1 m";
  const j = Math.floor(totalDetik / 3600);
  const m = Math.floor((totalDetik % 3600) / 60);
  return j > 0 ? `${j} j ${m} m` : `${m} m`;
}

/** Format "12:05" (menit:detik) atau "1:12:05" untuk timer segmen. */
export function formatTimer(totalDetik: number): string {
  const j = Math.floor(totalDetik / 3600);
  const m = Math.floor((totalDetik % 3600) / 60);
  const d = totalDetik % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return j > 0 ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
}

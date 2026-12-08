import "server-only";
import { QueryTypes } from "sequelize";
import { z } from "zod";
import type { DaftarQuery, DaftarRespons, KelompokGrup } from "@/contracts";
import { Id } from "@/contracts/common";
import { HttpError } from "./api";
import { sequelize } from "./db";
import { type BarisMeja, KOLOM_MEJA, kandidatPenemuan, keMejaRingkas, LOKASI_TERLIHAT } from "./penemuan-bersama";

/** Satu halaman berisi sejumlah Grup utuh, supaya Meja satu Grup tidak terbelah di dua halaman. */
const GRUP_PER_HALAMAN = 10;

type BarisDaftar = BarisMeja & {
  jarak_meter: number | null;
  kunci_grup: number;
  grup_jumlah_anggota: string;
};

/** Posisi Grup terakhir di halaman sebelumnya: kunci urut (jarak atau waktu) lalu id sebagai pemutus seri. */
const IsiCursor = z.object({ k: z.number().finite(), id: Id });
type IsiCursor = z.infer<typeof IsiCursor>;

function buatCursor(isi: IsiCursor): string {
  return Buffer.from(JSON.stringify(isi)).toString("base64url");
}

function bacaCursor(cursor: string): IsiCursor {
  let isi: unknown;
  try {
    isi = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cursor: "tidak valid" });
  }
  const parsed = IsiCursor.safeParse(isi);
  if (!parsed.success) throw new HttpError("VALIDATION_FAILED", "Data tidak valid", { cursor: "tidak valid" });
  return parsed.data;
}

/**
 * Daftar Meja dikelompokkan per Grup.
 *
 * Dengan lat+lng: Grup diurutkan dari Meja terdekatnya, Meja di dalam Grup dari yang terdekat.
 * Jarak Meja privat non-anggota diukur dari pusat kecamatan (`jarakPerkiraan`), sama seperti
 * titik yang mereka lihat di peta, supaya jarak tidak membocorkan lokasi asli (ADR-0005).
 * Hanya area: tidak ada titik acuan, jadi `jarakMeter` null dan urutan mengikuti waktu mulai.
 */
export async function ambilDaftar(query: DaftarQuery, userId: string): Promise<DaftarRespons> {
  const cursor = query.cursor ? bacaCursor(query.cursor) : null;

  const kandidat = await kandidatPenemuan(userId, query.waktu, query.minat);
  if (!kandidat) return { data: [], nextCursor: null };

  const bind = [...kandidat.bind];
  const param = (nilai: unknown) => {
    bind.push(nilai);
    return `$${bind.length}`;
  };

  const adaLokasi = query.lat !== undefined && query.lng !== undefined;
  let jarak = "null::int";
  let kunci = "(extract(epoch from mulai_rencana) * 1000)::float8";
  if (adaLokasi) {
    const acuan = `extensions.st_setsrid(extensions.st_makepoint(${param(query.lng)}, ${param(query.lat)}), 4326)::extensions.geography`;
    jarak = `round(extensions.st_distance(${LOKASI_TERLIHAT}, ${acuan}))::int`;
    kunci = `extensions.st_distance(${LOKASI_TERLIHAT}, ${acuan})::float8`;
  }

  // Area dicocokkan ke kecamatan saja, bukan alamat: mencari per alamat akan membocorkan letak Meja privat.
  const syaratArea = query.area ? `and lower(kecamatan) = lower(${param(query.area)})` : "";
  const syaratCursor = cursor
    ? `where (kunci_grup, grup_id) > (${param(cursor.k)}::float8, ${param(cursor.id)}::uuid)`
    : "";
  const batas = param(GRUP_PER_HALAMAN + 1);

  const baris = await sequelize.query<BarisDaftar>(
    `with ${kandidat.sql},
     terlihat as (
       select ${KOLOM_MEJA}, ${jarak} as jarak_meter, ${kunci} as kunci
       from kandidat
       where true ${syaratArea}
     ),
     per_grup as (
       select grup_id, min(kunci) as kunci_grup
       from terlihat
       group by grup_id
     ),
     halaman_ini as (
       select grup_id, kunci_grup from per_grup
       ${syaratCursor}
       order by kunci_grup, grup_id
       limit ${batas}
     )
     select t.*, h.kunci_grup,
       (select count(*) from grup_anggota ga where ga.grup_id = t.grup_id) as grup_jumlah_anggota
     from terlihat t
     join halaman_ini h on h.grup_id = t.grup_id
     order by h.kunci_grup, t.grup_id, t.kunci, t.id`,
    { bind, type: QueryTypes.SELECT },
  );

  return kelompokkan(baris, adaLokasi);
}

function kelompokkan(baris: BarisDaftar[], adaLokasi: boolean): DaftarRespons {
  const kelompok = new Map<string, KelompokGrup & { kunci: number }>();

  for (const row of baris) {
    const meja = {
      ...keMejaRingkas(row),
      jarakMeter: row.jarak_meter,
      jarakPerkiraan: adaLokasi && !row.boleh_persis,
    };

    const ada = kelompok.get(row.grup_id);
    if (ada) {
      ada.meja.push(meja);
      continue;
    }
    kelompok.set(row.grup_id, {
      kunci: row.kunci_grup,
      grup: {
        id: row.grup_id,
        nama: row.grup_nama,
        fotoUrl: null, // upload foto Grup belum ada; sama seperti lib/grup.ts
        visibilitas: row.grup_visibilitas,
        jumlahAnggota: Number(row.grup_jumlah_anggota),
      },
      meja: [meja],
    });
  }

  // Query mengambil satu Grup lebih dari ukuran halaman; kalau terambil, masih ada halaman berikutnya.
  const semua = [...kelompok.values()];
  const halaman = semua.slice(0, GRUP_PER_HALAMAN);
  const terakhir = halaman.at(-1);
  const adaLagi = semua.length > GRUP_PER_HALAMAN;

  return {
    data: halaman.map(({ grup, meja }) => ({ grup, meja })),
    nextCursor: adaLagi && terakhir ? buatCursor({ k: terakhir.kunci, id: terakhir.grup.id }) : null,
  };
}

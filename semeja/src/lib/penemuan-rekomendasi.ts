import "server-only";
import { QueryTypes } from "sequelize";
import { MAKS_REKOMENDASI, type RekomendasiQuery, type RekomendasiRespons } from "@/contracts";
import { sequelize } from "./db";
import { type BarisMeja, KOLOM_MEJA, kandidatPenemuan, keMejaRingkas, LOKASI_TERLIHAT } from "./penemuan-bersama";

type BarisRekomendasi = BarisMeja & { jarak_meter: number | null };

async function minatProfil(userId: string): Promise<string[]> {
  const baris = await sequelize.query<{ minat_id: string }>(
    "select minat_id from profile_minat where profile_id = $1",
    { bind: [userId], type: QueryTypes.SELECT },
  );
  return baris.map((b) => b.minat_id);
}

/**
 * Meja yang cocok dengan minat di profil saya, untuk bagian "Sesuai minatmu" di atas Daftar.
 *
 * Kecocokan memakai aturan filter minat penemuan (nama minat di mapel/topik), jadi rekomendasi
 * tidak pernah memuat Meja yang tidak akan muncul saat minat itu dipilih di filter. Meja yang
 * sudah saya ikuti, pimpin, atau co-host tidak ikut: rekomendasi untuk menemukan Meja baru.
 * Jarak Meja privat non-anggota diukur dari pusat kecamatan, sama seperti di Daftar (ADR-0005).
 */
export async function ambilRekomendasi(query: RekomendasiQuery, userId: string): Promise<RekomendasiRespons> {
  const minatIds = await minatProfil(userId);
  if (minatIds.length === 0) return { meja: [], adaMinat: false };

  const kandidat = await kandidatPenemuan(userId, query.waktu, minatIds);
  if (!kandidat) return { meja: [], adaMinat: true };

  const bind = [...kandidat.bind];
  const param = (nilai: unknown) => {
    bind.push(nilai);
    return `$${bind.length}`;
  };

  const adaLokasi = query.lat !== undefined && query.lng !== undefined;
  let jarak = "null::int";
  let urutan = "mulai_rencana";
  if (adaLokasi) {
    const acuan = `extensions.st_setsrid(extensions.st_makepoint(${param(query.lng)}, ${param(query.lat)}), 4326)::extensions.geography`;
    jarak = `round(extensions.st_distance(${LOKASI_TERLIHAT}, ${acuan}))::int`;
    urutan = "jarak_meter";
  }
  const syaratArea = query.area ? `and lower(kecamatan) = lower(${param(query.area)})` : "";

  const baris = await sequelize.query<BarisRekomendasi>(
    `with ${kandidat.sql}
     select ${KOLOM_MEJA}, ${jarak} as jarak_meter
     from kandidat
     where not saya_terlibat ${syaratArea}
     order by ${urutan}, id
     limit ${param(MAKS_REKOMENDASI)}`,
    { bind, type: QueryTypes.SELECT },
  );

  return {
    adaMinat: true,
    meja: baris.map((row) => ({
      ...keMejaRingkas(row),
      jarakMeter: row.jarak_meter,
      jarakPerkiraan: adaLokasi && !row.boleh_persis,
    })),
  };
}

import "server-only";
import { QueryTypes } from "sequelize";
import type { AreaPeta, PetaQuery, PetaRespons, TitikPeta } from "@/contracts";
import { sequelize } from "./db";
import { type BarisMeja, KOLOM_MEJA, kandidatPenemuan, keMejaRingkas, LOKASI_TERLIHAT } from "./penemuan-bersama";

/**
 * Meja yang boleh dilihat di dalam batas layar peta. Aturan privasi, area, waktu, minat, dan blokir
 * ada di kandidatPenemuan(); di sini hanya batas layar dan pengelompokan titik/area.
 * Meja privat non-anggota diuji terhadap pusat kecamatan, supaya posisi aslinya tidak bisa
 * ditebak dengan menggeser batas layar.
 */
export async function ambilPeta(query: PetaQuery, userId: string): Promise<PetaRespons> {
  const kandidat = await kandidatPenemuan(userId, query.waktu, query.minat, query.area, query.minatTeks);
  if (!kandidat) return { titik: [], area: [] };

  const bind = [...kandidat.bind, query.swLng, query.swLat, query.neLng, query.neLat];
  const n = bind.length;

  const baris = await sequelize.query<BarisMeja>(
    `with ${kandidat.sql}
     select ${KOLOM_MEJA}
     from kandidat
     where extensions.st_intersects(
       ${LOKASI_TERLIHAT},
       extensions.st_makeenvelope($${n - 3}, $${n - 2}, $${n - 1}, $${n}, 4326)::extensions.geography
     )
     order by mulai_rencana`,
    { bind, type: QueryTypes.SELECT },
  );

  return kelompokkan(baris);
}

function kelompokkan(baris: BarisMeja[]): PetaRespons {
  const titik = new Map<string, TitikPeta>();
  const area = new Map<string, AreaPeta>();

  for (const row of baris) {
    const meja = keMejaRingkas(row);

    if (row.tempat_id && row.tempat_nama && row.tempat_lat !== null && row.tempat_lng !== null) {
      const ada = titik.get(row.tempat_id);
      if (ada) {
        ada.meja.push(meja);
        continue;
      }
      titik.set(row.tempat_id, {
        tempatId: row.tempat_id,
        nama: row.tempat_nama,
        lokasi: { lat: row.tempat_lat, lng: row.tempat_lng },
        meja: [meja],
      });
      continue;
    }

    const ada = area.get(row.kecamatan);
    if (ada) {
      ada.meja.push(meja);
      ada.jumlahMeja += 1;
      continue;
    }
    area.set(row.kecamatan, {
      kecamatan: row.kecamatan,
      label: `Area ${row.kecamatan}`,
      pusat: { lat: row.pusat_lat, lng: row.pusat_lng },
      jumlahMeja: 1,
      meja: [meja],
    });
  }

  return { titik: [...titik.values()], area: [...area.values()] };
}

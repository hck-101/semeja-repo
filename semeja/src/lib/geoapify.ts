import "server-only";
import { QueryTypes } from "sequelize";
import { z } from "zod";
import { SaranTempat, Tempat, TIPE_TEMPAT_UMUM, type AutocompleteRespons } from "@/contracts/tempat";
import { daerahDariAlamatLama, namaKotaKabupaten, namaProvinsi } from "./daerah-tempat.cjs";
import { sequelize } from "@/lib/db";
import { pakaiKredit, type JenisPanggilan } from "@/lib/geoapify-kuota";

// Nama kecamatan bisa kembar di kota berbeda, jadi pusat tersimpan hanya dipakai ulang bila masih dekat dengan tempat baru.
const JARAK_MAKS_PUSAT_KECAMATAN_METER = 15_000;
const BATAS_WAKTU_GEOAPIFY_MS = 8_000;

const GeoProperties = z.object({
  place_id: z.string().min(1),
  name: z.string().optional(),
  formatted: z.string().optional(),
  address_line1: z.string().optional(),
  address_line2: z.string().optional(),
  lat: z.number().optional(),
  lon: z.number().optional(),
  categories: z.array(z.string()).optional(),
  result_type: z.string().optional(),
  district: z.string().optional(),
  city_district: z.string().optional(),
  suburb: z.string().optional(),
  county: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
}).passthrough();

const GeoFeatureCollection = z.object({
  features: z.array(z.object({
    properties: GeoProperties,
    geometry: z.object({ coordinates: z.unknown().optional() }).passthrough().optional(),
  }).passthrough()),
}).passthrough();

const Koordinat = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
type Koordinat = z.infer<typeof Koordinat>;

const TempatRow = z.object({
  id: z.string().uuid(),
  external_place_id: z.string(),
  nama: z.string(),
  alamat: z.string(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  tipe_utama: z.string().nullable(),
  is_publik: z.boolean(),
  kecamatan: z.string(),
  kota_kabupaten: z.string().nullable(),
  provinsi: z.string().nullable(),
});

export class GeoapifyError extends Error {
  constructor(message: string, readonly code: "PLACE_NOT_FOUND" | "RATE_LIMITED" | "INTERNAL") {
    super(message);
    this.name = "GeoapifyError";
  }
}

function geoapifyApiKey(): string {
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) throw new GeoapifyError("Kunci Geoapify belum dikonfigurasi.", "INTERNAL");
  return key;
}

/** Kategori Geoapify bertingkat ("catering.cafe.coffee_shop"), jadi subkategori ikut dihitung tempat umum. */
function isTipeUmum(kategori: string): boolean {
  return TIPE_TEMPAT_UMUM.some((tipe) => kategori === tipe || kategori.startsWith(`${tipe}.`));
}

/** Kategori tempat umum didahulukan supaya tipe_utama dan is_publik tidak pernah saling bertentangan. */
function pilihTipeUtama(categories: string[]): string | null {
  return categories.find(isTipeUmum) ?? categories.at(-1) ?? null;
}

function coordinatePair(properties: z.infer<typeof GeoProperties>, rawCoordinates?: unknown): Koordinat {
  const coordinates = Array.isArray(rawCoordinates) && typeof rawCoordinates[0] === "number" && typeof rawCoordinates[1] === "number"
    ? [rawCoordinates[0], rawCoordinates[1]]
    : undefined;
  const parsed = Koordinat.safeParse({
    lat: properties.lat ?? coordinates?.[1],
    lng: properties.lon ?? coordinates?.[0],
  });
  if (!parsed.success) throw new GeoapifyError("Geoapify tidak mengirim koordinat tempat yang valid.", "INTERNAL");
  return parsed.data;
}

async function geoapifyJson(url: URL, jenis: JenisPanggilan): Promise<unknown> {
  if (!(await pakaiKredit(jenis))) {
    throw new GeoapifyError("Kuota pencarian tempat hari ini sudah habis. Pilih tempat yang pernah dipakai, atau coba lagi besok.", "RATE_LIMITED");
  }

  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(BATAS_WAKTU_GEOAPIFY_MS) });
  } catch {
    throw new GeoapifyError("Layanan Geoapify tidak dapat dijangkau.", "INTERNAL");
  }

  if (response.status === 404) throw new GeoapifyError("Tempat tidak ditemukan.", "PLACE_NOT_FOUND");
  if (response.status === 429) throw new GeoapifyError("Batas permintaan Geoapify tercapai. Coba lagi nanti.", "RATE_LIMITED");
  if (!response.ok) throw new GeoapifyError("Geoapify gagal memproses permintaan tempat.", "INTERNAL");
  return response.json();
}

async function selectRows<T extends z.ZodType>(
  sql: string,
  schema: T,
  replacements: Record<string, string | number | boolean | null>,
): Promise<z.output<T>[]> {
  let rawRows: unknown;
  try {
    rawRows = await sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
  } catch {
    throw new GeoapifyError("Data tempat dari database gagal dibaca.", "INTERNAL");
  }
  const rows = z.array(schema).safeParse(rawRows);
  if (!rows.success) throw new GeoapifyError("Format data tempat di database tidak sesuai.", "INTERNAL");
  return rows.data;
}

type CariTempatInput = { q: string; umum?: boolean; lat?: number; lng?: number };

/** Saran dari tempat yang sudah tersimpan; dipakai saat kuota autocomplete habis. Memilihnya tidak memakan kredit. */
async function cariTempatTersimpan(input: CariTempatInput): Promise<SaranTempat[]> {
  const aman = input.q.replace(/[\\%_]/g, "\\$&");
  const hasOrigin = input.lat !== undefined && input.lng !== undefined;
  const rows = await selectRows(
    `SELECT external_place_id, nama, alamat
    FROM tempat
    WHERE (NOT :umum OR is_publik)
      AND (nama ILIKE :pola ESCAPE '\\' OR alamat ILIKE :pola ESCAPE '\\')
    ORDER BY
      (nama ILIKE :awalan ESCAPE '\\') DESC,
      CASE WHEN :hasOrigin THEN extensions.ST_Distance(
        lokasi,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:lng, :lat), 4326)::extensions.geography
      ) END ASC NULLS LAST,
      nama ASC
    LIMIT 8`,
    z.object({ external_place_id: z.string(), nama: z.string(), alamat: z.string() }),
    { pola: `%${aman}%`, awalan: `${aman}%`, umum: input.umum ?? false, hasOrigin, lat: input.lat ?? 0, lng: input.lng ?? 0 },
  );
  return rows.map((row) => ({ placeId: row.external_place_id, judul: row.nama, subjudul: row.alamat }));
}

// Mengubah bentuk respons provider ke kontrak internal yang stabil.
export async function searchGeoapifyPlaces(input: CariTempatInput): Promise<AutocompleteRespons> {
  const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  url.searchParams.set("text", input.q);
  url.searchParams.set("filter", "countrycode:id");
  if (input.umum) url.searchParams.set("type", "amenity");
  url.searchParams.set("lang", "id");
  url.searchParams.set("limit", "8");
  url.searchParams.set("apiKey", geoapifyApiKey());
  if (input.lat !== undefined && input.lng !== undefined) {
    url.searchParams.set("bias", `proximity:${input.lng},${input.lat}`);
  }

  let payload: unknown;
  try {
    payload = await geoapifyJson(url, "autocomplete");
  } catch (error) {
    // Batas autocomplete kita sendiri dan 429 dari Geoapify sama-sama dialihkan ke cache, bukan jadi error.
    if (error instanceof GeoapifyError && error.code === "RATE_LIMITED") {
      return { saran: await cariTempatTersimpan(input), sumber: "cache" };
    }
    throw error;
  }

  const result = GeoFeatureCollection.safeParse(payload);
  if (!result.success) throw new GeoapifyError("Format respons Geoapify tidak dikenali.", "INTERNAL");

  // Geoapify bisa mengirim place_id yang sama lebih dari sekali; placeId dipakai sebagai key list di klien.
  const placeIdTerlihat = new Set<string>();
  const saran = result.data.features.flatMap(({ properties }) => {
    const judul = properties.name ?? properties.address_line1;
    if (!judul || placeIdTerlihat.has(properties.place_id)) return [];
    placeIdTerlihat.add(properties.place_id);
    return [SaranTempat.parse({
      placeId: properties.place_id,
      judul,
      subjudul: properties.address_line2 ?? properties.formatted ?? "",
    })];
  });
  return { saran, sumber: "geoapify" };
}

async function readCachedPlace(placeId: string) {
  const [row] = await selectRows(
    `SELECT id, external_place_id, nama, alamat,
      extensions.ST_Y(lokasi::extensions.geometry) AS lat,
      extensions.ST_X(lokasi::extensions.geometry) AS lng,
      tipe_utama, is_publik, kecamatan, kota_kabupaten, provinsi
    FROM tempat WHERE external_place_id = :placeId LIMIT 1`,
    TempatRow,
    { placeId },
  );
  if (!row) return null;

  const tempat = Tempat.parse({
    id: row.id,
    placeId: row.external_place_id,
    nama: row.nama,
    alamat: row.alamat,
    lokasi: { lat: row.lat, lng: row.lng },
    tipeUtama: row.tipe_utama,
    isPublik: row.is_publik,
    kecamatan: row.kecamatan,
  });
  return { tempat, kotaKabupaten: row.kota_kabupaten, provinsi: row.provinsi };
}

async function fetchPlaceDetails(placeId: string) {
  const url = new URL("https://api.geoapify.com/v2/place-details");
  url.searchParams.set("id", placeId);
  url.searchParams.set("lang", "id");
  url.searchParams.set("apiKey", geoapifyApiKey());
  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url, "place_details"));
  if (!result.success || !result.data.features[0]) {
    throw new GeoapifyError("Detail tempat dari Geoapify tidak dikenali.", "INTERNAL");
  }
  return result.data.features[0];
}

/** Pusat kecamatan dari tempat yang sudah tersimpan, supaya tidak menghabiskan kredit Geoapify untuk geocoding ulang. */
async function storedDistrictCenter(kecamatan: string, lokasi: Koordinat): Promise<Koordinat | null> {
  const [row] = await selectRows(
    `SELECT
      extensions.ST_Y(kecamatan_pusat::extensions.geometry) AS lat,
      extensions.ST_X(kecamatan_pusat::extensions.geometry) AS lng
    FROM tempat
    WHERE lower(kecamatan) = lower(:kecamatan)
      AND extensions.ST_DWithin(
        kecamatan_pusat,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:lng, :lat), 4326)::extensions.geography,
        :jarakMaks
      )
    LIMIT 1`,
    Koordinat,
    { kecamatan, lat: lokasi.lat, lng: lokasi.lng, jarakMaks: JARAK_MAKS_PUSAT_KECAMATAN_METER },
  );
  return row ?? null;
}

async function geocodeDistrictCenter(kecamatan: string, kota: string | undefined): Promise<Koordinat> {
  if (!kota || kecamatan === "Lainnya") {
    throw new GeoapifyError("Kecamatan tempat tidak dapat dipastikan.", "INTERNAL");
  }
  const url = new URL("https://api.geoapify.com/v1/geocode/search");
  url.searchParams.set("text", `${kecamatan}, ${kota}, Indonesia`);
  url.searchParams.set("filter", "countrycode:id");
  url.searchParams.set("lang", "id");
  url.searchParams.set("type", "locality");
  url.searchParams.set("limit", "1");
  url.searchParams.set("apiKey", geoapifyApiKey());

  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url, "geocode"));
  const namaDicari = kecamatan.toLocaleLowerCase("id");
  const feature = result.success ? result.data.features.find(({ properties }) =>
    properties.result_type === "district"
    || properties.district?.toLocaleLowerCase("id") === namaDicari
    || properties.name?.toLocaleLowerCase("id") === namaDicari,
  ) : undefined;
  if (!feature) throw new GeoapifyError("Pusat kecamatan tidak ditemukan Geoapify.", "INTERNAL");
  return coordinatePair(feature.properties, feature.geometry?.coordinates);
}

async function daerahPadaLokasi(lokasi: Koordinat) {
  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.searchParams.set("lat", String(lokasi.lat));
  url.searchParams.set("lon", String(lokasi.lng));
  url.searchParams.set("type", "locality");
  url.searchParams.set("lang", "id");
  url.searchParams.set("limit", "5");
  url.searchParams.set("apiKey", geoapifyApiKey());
  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url, "reverse"));
  if (!result.success) return null;
  const feature = result.data.features.find(({ properties }) => properties.result_type === "district")
    ?? result.data.features.find(({ properties }) => properties.district || properties.city_district);
  return feature?.properties ?? null;
}

function bacaDaerahTempat(properties: z.infer<typeof GeoProperties>, alamat: string, kecamatan: string) {
  const daerahAlamat = daerahDariAlamatLama(alamat, kecamatan);
  const provinsi = namaProvinsi(properties.state) ?? daerahAlamat.provinsi;
  const kandidatKota = [properties.county, properties.city]
    .map(namaKotaKabupaten)
    .filter((nama): nama is string => nama !== null && nama.toLowerCase() !== kecamatan.toLowerCase()
      && namaProvinsi(nama)?.toLowerCase() !== provinsi?.toLowerCase());
  const kotaKabupaten = kandidatKota.find((nama) => /^(?:kota|kabupaten)\s+/i.test(nama))
    ?? daerahAlamat.kotaKabupaten ?? kandidatKota[0] ?? null;
  return { kotaKabupaten, provinsi };
}

async function lengkapiDaerahTempatLama(tempat: Tempat) {
  try {
    const { properties } = await fetchPlaceDetails(tempat.placeId);
    const { kotaKabupaten, provinsi } = bacaDaerahTempat(properties, properties.formatted ?? tempat.alamat, tempat.kecamatan);
    if (!kotaKabupaten && !provinsi) return;

    await sequelize.query(
      `UPDATE tempat
       SET kota_kabupaten = coalesce(kota_kabupaten, :kotaKabupaten), provinsi = coalesce(provinsi, :provinsi)
       WHERE id = :id`,
      { replacements: { id: tempat.id, kotaKabupaten, provinsi }, type: QueryTypes.UPDATE },
    );
  } catch {
    // Tempat di cache tetap bisa dipilih ketika layanan pelengkap wilayah tidak tersedia.
  }
}

// Lokasi cache dengan data wilayah lengkap langsung dikembalikan.
export async function resolveGeoapifyPlace(placeId: string): Promise<Tempat> {
  const cached = await readCachedPlace(placeId);
  if (cached) {
    if ((!cached.kotaKabupaten || !cached.provinsi) && !placeId.startsWith("seed-")) await lengkapiDaerahTempatLama(cached.tempat);
    return cached.tempat;
  }

  const feature = await fetchPlaceDetails(placeId);
  const { properties } = feature;
  const lokasi = coordinatePair(properties, feature.geometry?.coordinates);
  const nama = properties.name ?? properties.address_line1;
  if (!nama) throw new GeoapifyError("Nama tempat tidak tersedia.", "PLACE_NOT_FOUND");

  const dariKoordinat = properties.district || properties.city_district ? null : await daerahPadaLokasi(lokasi);
  const kecamatanMentah = properties.district
    ?? properties.city_district
    ?? dariKoordinat?.district
    ?? dariKoordinat?.city_district
    ?? dariKoordinat?.name
    ?? properties.suburb
    ?? "Lainnya";
  const kecamatan = kecamatanMentah.replace(/^(kecamatan|kec\.)\s+/i, "").trim() || "Lainnya";
  const pusat = await storedDistrictCenter(kecamatan, lokasi)
    ?? await geocodeDistrictCenter(kecamatan, properties.city ?? properties.county ?? dariKoordinat?.city ?? dariKoordinat?.county);
  const tipeUtama = pilihTipeUtama(properties.categories ?? []);
  const alamat = properties.formatted ?? properties.address_line2 ?? properties.address_line1 ?? nama;
  const { kotaKabupaten, provinsi } = bacaDaerahTempat({
    ...properties,
    county: properties.county ?? dariKoordinat?.county,
    city: properties.city ?? dariKoordinat?.city,
    state: properties.state ?? dariKoordinat?.state,
  }, alamat, kecamatan);

  try {
    await sequelize.query(
      `INSERT INTO tempat (
        external_place_id, nama, alamat, lokasi, tipe_utama, is_publik, kecamatan, kecamatan_pusat, kota_kabupaten, provinsi
      ) VALUES (
        :placeId, :nama, :alamat,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:placeLng, :placeLat), 4326)::extensions.geography,
        :tipeUtama, :isPublik, :kecamatan,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:centerLng, :centerLat), 4326)::extensions.geography,
        :kotaKabupaten, :provinsi
      )
      ON CONFLICT (external_place_id) DO NOTHING`,
      {
        replacements: {
          placeId,
          nama,
          alamat,
          placeLng: lokasi.lng,
          placeLat: lokasi.lat,
          tipeUtama,
          isPublik: tipeUtama !== null && isTipeUmum(tipeUtama),
          kecamatan,
          kotaKabupaten,
          provinsi,
          centerLng: pusat.lng,
          centerLat: pusat.lat,
        },
        type: QueryTypes.INSERT,
      },
    );
  } catch {
    throw new GeoapifyError("Tempat gagal disimpan ke database.", "INTERNAL");
  }

  // DO NOTHING + baca ulang: jika dua pengguna memilih tempat yang sama bersamaan, keduanya menerima baris yang sama.
  const stored = await readCachedPlace(placeId);
  if (!stored) throw new GeoapifyError("Tempat tersimpan tetapi tidak dapat dibaca kembali.", "INTERNAL");
  return stored.tempat;
}

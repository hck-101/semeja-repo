import "server-only";
import { QueryTypes } from "sequelize";
import { z } from "zod";
import { SaranTempat, Tempat, TIPE_TEMPAT_UMUM } from "@/contracts/tempat";
import { sequelize } from "@/lib/db";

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
}).passthrough();

const GeoFeatureCollection = z.object({
  features: z.array(z.object({
    properties: GeoProperties,
    geometry: z.object({ coordinates: z.unknown().optional() }).passthrough().optional(),
  }).passthrough()),
}).passthrough();

const PlaceRow = z.object({
  id: z.string().uuid(),
  external_place_id: z.string(),
  nama: z.string(),
  alamat: z.string(),
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  tipe_utama: z.string().nullable(),
  is_publik: z.boolean(),
  kecamatan: z.string(),
}).passthrough();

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

function isPublicPlace(categories: string[]): boolean {
  return categories.some((category) => TIPE_TEMPAT_UMUM.some(
    (allowed) => category === allowed || category.startsWith(`${allowed}.`),
  ));
}

function coordinatePair(properties: z.infer<typeof GeoProperties>, rawCoordinates?: unknown): { lat: number; lng: number } {
  const coordinates = Array.isArray(rawCoordinates) && typeof rawCoordinates[0] === "number" && typeof rawCoordinates[1] === "number"
    ? [rawCoordinates[0], rawCoordinates[1]]
    : undefined;
  const lat = properties.lat ?? coordinates?.[1];
  const lng = properties.lon ?? coordinates?.[0];
  if (lat === undefined || lng === undefined || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new GeoapifyError("Geoapify tidak mengirim koordinat tempat yang valid.", "INTERNAL");
  }
  return { lat, lng };
}

async function geoapifyJson(url: URL): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  } catch {
    throw new GeoapifyError("Layanan Geoapify tidak dapat dijangkau.", "INTERNAL");
  }

  if (response.status === 404) throw new GeoapifyError("Tempat tidak ditemukan.", "PLACE_NOT_FOUND");
  if (response.status === 429) throw new GeoapifyError("Batas permintaan Geoapify tercapai. Coba lagi nanti.", "RATE_LIMITED");
  if (!response.ok) throw new GeoapifyError("Geoapify gagal memproses permintaan tempat.", "INTERNAL");
  return response.json();
}

// Mengubah bentuk respons provider ke kontrak internal yang stabil.
export async function searchGeoapifyPlaces(input: {
  q: string;
  lat?: number;
  lng?: number;
}): Promise<z.infer<typeof SaranTempat>[]> {
  const url = new URL("https://api.geoapify.com/v1/geocode/autocomplete");
  url.searchParams.set("text", input.q);
  url.searchParams.set("filter", "countrycode:id");
  url.searchParams.set("lang", "id");
  url.searchParams.set("limit", "8");
  url.searchParams.set("apiKey", geoapifyApiKey());
  if (input.lat !== undefined && input.lng !== undefined) {
    url.searchParams.set("bias", `proximity:${input.lng},${input.lat}`);
  }

  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url));
  if (!result.success) throw new GeoapifyError("Format respons Geoapify tidak dikenali.", "INTERNAL");

  return result.data.features.flatMap(({ properties }) => {
    const judul = properties.name ?? properties.address_line1;
    if (!judul) return [];
    return [SaranTempat.parse({
      placeId: properties.place_id,
      judul,
      subjudul: properties.address_line2 ?? properties.formatted ?? "",
    })];
  });
}

async function readCachedPlace(placeId: string): Promise<z.infer<typeof Tempat> | null> {
  let rawRows: unknown;
  try {
    rawRows = await sequelize.query(
      `SELECT id, external_place_id, nama, alamat,
        extensions.ST_X(lokasi::extensions.geometry) AS lng,
        extensions.ST_Y(lokasi::extensions.geometry) AS lat,
        tipe_utama, is_publik, kecamatan
      FROM tempat WHERE external_place_id = :placeId LIMIT 1`,
      { replacements: { placeId }, type: QueryTypes.SELECT },
    );
  } catch {
    throw new GeoapifyError("Data tempat dari database gagal dibaca.", "INTERNAL");
  }

  const rows = z.array(PlaceRow).safeParse(rawRows);
  if (!rows.success) throw new GeoapifyError("Format data tempat di database tidak sesuai.", "INTERNAL");
  const row = rows.data[0];
  if (!row) return null;

  return Tempat.parse({
    id: row.id,
    placeId: row.external_place_id,
    nama: row.nama,
    alamat: row.alamat,
    lokasi: { lat: row.lat, lng: row.lng },
    tipeUtama: row.tipe_utama,
    isPublik: row.is_publik,
    kecamatan: row.kecamatan,
  });
}

async function fetchPlaceDetails(placeId: string) {
  const url = new URL("https://api.geoapify.com/v2/place-details");
  url.searchParams.set("id", placeId);
  url.searchParams.set("lang", "id");
  url.searchParams.set("apiKey", geoapifyApiKey());
  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url));
  if (!result.success || !result.data.features[0]) {
    throw new GeoapifyError("Detail tempat dari Geoapify tidak dikenali.", "INTERNAL");
  }
  return result.data.features[0];
}

async function districtCenter(kecamatan: string, kota: string | undefined) {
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

  const payload = await geoapifyJson(url);
  const result = GeoFeatureCollection.safeParse(payload);
  const feature = result.success ? result.data.features.find(({ properties }) =>
    properties.result_type === "district"
    || properties.district?.toLocaleLowerCase("id") === kecamatan.toLocaleLowerCase("id")
    || properties.name?.toLocaleLowerCase("id") === kecamatan.toLocaleLowerCase("id"),
  ) : undefined;
  if (!feature) throw new GeoapifyError("Pusat kecamatan tidak ditemukan Geoapify.", "INTERNAL");
  return coordinatePair(feature.properties, feature.geometry?.coordinates);
}

async function districtAtLocation(lokasi: { lat: number; lng: number }) {
  const url = new URL("https://api.geoapify.com/v1/geocode/reverse");
  url.searchParams.set("lat", String(lokasi.lat));
  url.searchParams.set("lon", String(lokasi.lng));
  url.searchParams.set("type", "locality");
  url.searchParams.set("lang", "id");
  url.searchParams.set("limit", "5");
  url.searchParams.set("apiKey", geoapifyApiKey());
  const result = GeoFeatureCollection.safeParse(await geoapifyJson(url));
  if (!result.success) return null;
  const feature = result.data.features.find(({ properties }) => properties.result_type === "district")
    ?? result.data.features.find(({ properties }) => properties.district || properties.city_district);
  return feature?.properties.district ?? feature?.properties.city_district ?? feature?.properties.name ?? null;
}

// Resolve cache terlebih dahulu agar pemilihan tempat berulang tidak memanggil provider.
export async function resolveGeoapifyPlace(placeId: string): Promise<z.infer<typeof Tempat>> {
  const cached = await readCachedPlace(placeId);
  if (cached) return cached;

  const feature = await fetchPlaceDetails(placeId);
  const { properties } = feature;
  const lokasi = coordinatePair(properties, feature.geometry?.coordinates);
  const nama = properties.name ?? properties.address_line1;
  if (!nama) throw new GeoapifyError("Nama tempat tidak tersedia.", "PLACE_NOT_FOUND");

  const kecamatanMentah = properties.district
    ?? properties.city_district
    ?? await districtAtLocation(lokasi)
    ?? properties.suburb
    ?? "Lainnya";
  const kecamatan = kecamatanMentah.replace(/^(kecamatan|kec\.)\s+/i, "").trim() || "Lainnya";
  const pusat = await districtCenter(kecamatan, properties.city ?? properties.county);
  const categories = properties.categories ?? [];
  const placeType = categories.at(-1) ?? null;
  try {
    await sequelize.query(
      `INSERT INTO tempat (
        external_place_id, nama, alamat, lokasi, tipe_utama, is_publik, kecamatan, kecamatan_pusat
      ) VALUES (
        :placeId, :nama, :alamat,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:placeLng, :placeLat), 4326)::extensions.geography,
        :placeType, :isPublic, :kecamatan,
        extensions.ST_SetSRID(extensions.ST_MakePoint(:centerLng, :centerLat), 4326)::extensions.geography
      )
      ON CONFLICT (external_place_id) DO UPDATE SET
        nama = EXCLUDED.nama,
        alamat = EXCLUDED.alamat,
        lokasi = EXCLUDED.lokasi,
        tipe_utama = EXCLUDED.tipe_utama,
        is_publik = EXCLUDED.is_publik,
        kecamatan = EXCLUDED.kecamatan,
        kecamatan_pusat = EXCLUDED.kecamatan_pusat`,
      {
        replacements: {
          placeId,
          nama,
          alamat: properties.formatted ?? properties.address_line2 ?? properties.address_line1 ?? nama,
          placeLng: lokasi.lng,
          placeLat: lokasi.lat,
          placeType,
          isPublic: isPublicPlace(categories),
          kecamatan,
          centerLng: pusat.lng,
          centerLat: pusat.lat,
        },
        type: QueryTypes.RAW,
      },
    );
  } catch {
    throw new GeoapifyError("Tempat gagal disimpan ke database.", "INTERNAL");
  }

  const storedPlace = await readCachedPlace(placeId);
  if (!storedPlace) throw new GeoapifyError("Tempat tersimpan tetapi tidak dapat dibaca kembali.", "INTERNAL");
  return storedPlace;
}

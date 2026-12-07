import "server-only";
import { z } from "zod";
import { SaranTempat, Tempat, TIPE_TEMPAT_UMUM } from "@/contracts/tempat";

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
  lokasi: z.union([
    z.object({ type: z.literal("Point"), coordinates: z.tuple([z.number(), z.number()]) }),
    z.string(),
  ]),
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

function supabaseAdminConfig(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new GeoapifyError("Konfigurasi database tempat belum tersedia.", "INTERNAL");
  return { url: url.replace(/\/$/, ""), key };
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
  const { url, key } = supabaseAdminConfig();
  const query = new URLSearchParams({
    select: "id,external_place_id,nama,alamat,lokasi,tipe_utama,is_publik,kecamatan",
    external_place_id: `eq.${placeId}`,
    limit: "1",
  });
  const response = await fetch(`${url}/rest/v1/tempat?${query}`, {
    headers: { apikey: key, authorization: `Bearer ${key}` },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new GeoapifyError("Data tempat dari database gagal dibaca.", "INTERNAL");

  const rows = z.array(PlaceRow).safeParse(await response.json());
  if (!rows.success) throw new GeoapifyError("Format data tempat di database tidak sesuai.", "INTERNAL");
  const row = rows.data[0];
  if (!row) return null;

  let lokasi: { lat: number; lng: number };
  if (typeof row.lokasi === "string") {
    const match = row.lokasi.match(/^POINT\((-?[\d.]+) (-?[\d.]+)\)$/);
    if (match) {
      lokasi = { lng: Number(match[1]), lat: Number(match[2]) };
    } else {
      lokasi = parseEwkbPoint(row.lokasi);
    }
  } else {
    lokasi = { lng: row.lokasi.coordinates[0], lat: row.lokasi.coordinates[1] };
  }

  return Tempat.parse({
    id: row.id,
    placeId: row.external_place_id,
    nama: row.nama,
    alamat: row.alamat,
    lokasi,
    tipeUtama: row.tipe_utama,
    isPublik: row.is_publik,
    kecamatan: row.kecamatan,
  });
}

// Supabase serializes PostGIS geography values as EWKB hex in REST responses.
function parseEwkbPoint(value: string): { lat: number; lng: number } {
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) {
    throw new GeoapifyError("Format koordinat tempat di database tidak dikenali.", "INTERNAL");
  }

  const bytes = Uint8Array.from(value.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
  if (bytes.length < 21) throw new GeoapifyError("Koordinat tempat di database tidak lengkap.", "INTERNAL");
  const view = new DataView(bytes.buffer);
  const littleEndian = bytes[0] === 1;
  if (!littleEndian && bytes[0] !== 0) throw new GeoapifyError("Format koordinat tempat di database tidak dikenali.", "INTERNAL");

  const geometryType = view.getUint32(1, littleEndian);
  const isPoint = (geometryType & 0xff) === 1;
  const hasSrid = (geometryType & 0x20000000) !== 0;
  if (!isPoint) throw new GeoapifyError("Lokasi cache bukan titik koordinat.", "INTERNAL");

  const coordinateOffset = 1 + 4 + (hasSrid ? 4 : 0);
  const lng = view.getFloat64(coordinateOffset, littleEndian);
  const lat = view.getFloat64(coordinateOffset + 8, littleEndian);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    throw new GeoapifyError("Koordinat tempat di database tidak valid.", "INTERNAL");
  }
  return { lat, lng };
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
  const { url, key } = supabaseAdminConfig();
  const query = new URLSearchParams({ on_conflict: "external_place_id", select: "id,external_place_id,nama,alamat,lokasi,tipe_utama,is_publik,kecamatan" });
  const response = await fetch(`${url}/rest/v1/tempat?${query}`, {
    method: "POST",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify({
      external_place_id: placeId,
      nama,
      alamat: properties.formatted ?? properties.address_line2 ?? properties.address_line1 ?? nama,
      lokasi: `POINT(${lokasi.lng} ${lokasi.lat})`,
      tipe_utama: placeType,
      is_publik: isPublicPlace(categories),
      kecamatan,
      kecamatan_pusat: `POINT(${pusat.lng} ${pusat.lat})`,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new GeoapifyError("Tempat gagal disimpan ke database.", "INTERNAL");
  const rows = z.array(PlaceRow).safeParse(await response.json());
  if (!rows.success || !rows.data[0]) throw new GeoapifyError("Respons penyimpanan tempat tidak dikenali.", "INTERNAL");
  return (await readCachedPlace(rows.data[0].external_place_id)) ?? Tempat.parse({
    id: rows.data[0].id,
    placeId,
    nama,
    alamat: properties.formatted ?? properties.address_line2 ?? properties.address_line1 ?? nama,
    lokasi,
    tipeUtama: placeType,
    isPublik: isPublicPlace(categories),
    kecamatan,
  });
}

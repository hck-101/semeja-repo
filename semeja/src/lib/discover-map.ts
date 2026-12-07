import "server-only";
import { z } from "zod";
import { DiscoverMapQuery, MejaRingkasPeta, type DiscoverMapResponse } from "@/contracts/discover";
import { LatLng, Timestamp } from "@/contracts/common";
import { AktivitasRundown, RentangWaktu, StatusMeja, VisibilitasGrup } from "@/contracts/enums";

export const MejaRow = z.object({
  id: z.string().uuid(),
  grup_id: z.string().uuid(),
  tempat_id: z.string().uuid(),
  host_id: z.string().uuid(),
  cohost_id: z.string().uuid().nullable(),
  mapel: z.string(),
  topik: z.string(),
  jam_mulai_at: Timestamp.nullable(),
  mulai_rencana: Timestamp,
  selesai_rencana: Timestamp,
  status: StatusMeja,
  segmen_aktif_id: z.string().uuid().nullable(),
}).passthrough();

export const GrupRow = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  nama: z.string(),
  visibilitas: VisibilitasGrup,
}).passthrough();

export const TempatRow = z.object({
  id: z.string().uuid(),
  external_place_id: z.string(),
  nama: z.string(),
  alamat: z.string(),
  lokasi: z.unknown(),
  tipe_utama: z.string().nullable(),
  is_publik: z.boolean(),
  kecamatan: z.string(),
  kecamatan_pusat: z.unknown(),
}).passthrough();

export const AnggotaRow = z.object({ grup_id: z.string().uuid(), profile_id: z.string().uuid() }).passthrough();
export const BlockRow = z.object({ pemblokir_id: z.string().uuid(), diblokir_id: z.string().uuid() }).passthrough();
export const PesertaRow = z.object({
  meja_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  checkin_at: Timestamp.nullable(),
}).passthrough();
export const SegmenRow = z.object({
  id: z.string().uuid(),
  aktivitas: AktivitasRundown,
  mulai_at: Timestamp.nullable(),
}).passthrough();
export const MinatRow = z.object({ id: z.string().uuid(), nama: z.string() }).passthrough();

const RawRows = z.array(z.unknown());

export class DiscoverMapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DiscoverMapError";
  }
}

function serviceConfig(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new DiscoverMapError("Konfigurasi server Supabase belum lengkap.");
  return { url: url.replace(/\/$/, ""), key };
}

export async function fetchRows(table: string, filters: Record<string, string>): Promise<unknown[]> {
  const { url, key } = serviceConfig();
  const query = new URLSearchParams(filters);
  let response: Response;
  try {
    response = await fetch(`${url}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new DiscoverMapError("Database Semeja tidak dapat dijangkau.");
  }
  if (!response.ok) throw new DiscoverMapError("Data peta gagal dimuat dari database.");
  const parsed = RawRows.safeParse(await response.json());
  if (!parsed.success) throw new DiscoverMapError("Format data database tidak dikenali.");
  return parsed.data;
}

export function parseRows<T extends z.ZodType>(schema: T, rows: unknown[]): z.output<T>[] {
  const parsed = z.array(schema).safeParse(rows);
  if (!parsed.success) throw new DiscoverMapError("Data peta di database tidak sesuai kontrak.");
  return parsed.data;
}

export function inFilter(ids: string[]): string {
  return `in.(${ids.join(",")})`;
}

export function mostRecentTimestamp(values: (string | null)[]): string | null {
  const timestamps = values.filter((value): value is string => value !== null);
  return timestamps.reduce<string | null>((latest, value) =>
    latest === null || Date.parse(value) > Date.parse(latest) ? value : latest, null);
}

export function pointFromGeography(value: unknown): z.infer<typeof LatLng> | null {
  if (typeof value === "object" && value !== null && "coordinates" in value) {
    const parsed = z.object({ coordinates: z.tuple([z.number(), z.number()]) }).safeParse(value);
    if (parsed.success) return LatLng.parse({ lat: parsed.data.coordinates[1], lng: parsed.data.coordinates[0] });
  }

  if (typeof value !== "string") return null;
  const wkt = value.match(/^POINT\((-?[\d.]+) (-?[\d.]+)\)$/);
  if (wkt) {
    const parsed = LatLng.safeParse({ lng: Number(wkt[1]), lat: Number(wkt[2]) });
    return parsed.success ? parsed.data : null;
  }
  if (!/^(?:[0-9a-f]{2})+$/i.test(value)) return null;

  const bytes = Uint8Array.from(value.match(/.{2}/g) ?? [], (byte) => Number.parseInt(byte, 16));
  if (bytes.length < 21) return null;
  const littleEndian = bytes[0] === 1;
  if (!littleEndian && bytes[0] !== 0) return null;
  const view = new DataView(bytes.buffer);
  const geometryType = view.getUint32(1, littleEndian);
  if ((geometryType & 0xff) !== 1) return null;
  const coordinateOffset = 1 + 4 + ((geometryType & 0x20000000) === 0 ? 0 : 4);
  if (bytes.length < coordinateOffset + 16) return null;
  const lng = view.getFloat64(coordinateOffset, littleEndian);
  const lat = view.getFloat64(coordinateOffset + 8, littleEndian);
  const parsed = LatLng.safeParse({ lat, lng });
  return parsed.success ? parsed.data : null;
}

function wibMidnight(date: Date): Date {
  const wibDate = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return new Date(Date.UTC(wibDate.getUTCFullYear(), wibDate.getUTCMonth(), wibDate.getUTCDate()) - 7 * 60 * 60 * 1000);
}

export function timeRange(waktu: z.infer<typeof RentangWaktu>, now: Date): { start: Date; end: Date } {
  const dayMilliseconds = 24 * 60 * 60 * 1000;
  if (waktu === "minggu_ini") return { start: now, end: new Date(now.getTime() + 7 * dayMilliseconds) };
  const start = wibMidnight(now);
  return { start, end: new Date(start.getTime() + dayMilliseconds) };
}

function isInBounds(point: z.infer<typeof LatLng>, bounds: z.infer<typeof DiscoverMapQuery>): boolean {
  return point.lat >= bounds.swLat && point.lat <= bounds.neLat
    && point.lng >= bounds.swLng && point.lng <= bounds.neLng;
}

function normalizeText(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("id").trim();
}

export function matchesInterests(row: z.infer<typeof MejaRow>, minatNames: string[]): boolean {
  if (minatNames.length === 0) return true;
  const subject = normalizeText(`${row.mapel} ${row.topik}`);
  return minatNames.some((name) => subject.includes(normalizeText(name)));
}

export function isLive(status: z.infer<typeof StatusMeja>): boolean {
  return status === "berlangsung" || status === "istirahat" || status === "jeda";
}

export function matchesTime(row: z.infer<typeof MejaRow>, waktu: z.infer<typeof RentangWaktu>, range: { start: Date; end: Date }): boolean {
  if (isLive(row.status)) return true;
  if (waktu === "sekarang" || row.status !== "terjadwal") return false;
  const start = Date.parse(row.mulai_rencana);
  return start >= range.start.getTime() && start < range.end.getTime();
}

function mapQuery(waktu: z.infer<typeof RentangWaktu>, range: { start: Date; end: Date }): Record<string, string> {
  const filters: Record<string, string> = {
    select: "id,grup_id,tempat_id,host_id,cohost_id,mapel,topik,jam_mulai_at,mulai_rencana,selesai_rencana,status,segmen_aktif_id",
    limit: "1000",
  };
  const liveStatuses = "berlangsung,istirahat,jeda";
  if (waktu === "sekarang") {
    filters.status = `in.(${liveStatuses})`;
    return filters;
  }

  filters.or = `(and(status.eq.terjadwal,mulai_rencana.gte.${range.start.toISOString()},mulai_rencana.lt.${range.end.toISOString()}),status.in.(${liveStatuses}))`;
  return filters;
}

function emptyResponse(): DiscoverMapResponse {
  return { titik: [], area: [] };
}

// Filter blokir, membership, bounds, dan privasi sebelum lokasi dikirim ke klien.
export async function loadDiscoverMap(input: z.infer<typeof DiscoverMapQuery>, userId: string): Promise<DiscoverMapResponse> {
  const range = timeRange(input.waktu, new Date());
  const rawMeja = await fetchRows("meja", mapQuery(input.waktu, range));
  const candidateMeja = parseRows(MejaRow, rawMeja).filter((row) => matchesTime(row, input.waktu, range));
  if (candidateMeja.length === 0) return emptyResponse();

  const groupIds = [...new Set(candidateMeja.map((row) => row.grup_id))];
  const placeIds = [...new Set(candidateMeja.map((row) => row.tempat_id))];
  const mejaIds = candidateMeja.map((row) => row.id);
  const [rawGroups, rawPlaces, rawMembers, rawBlocks, rawParticipants, rawMinat] = await Promise.all([
    fetchRows("grup", { select: "id,owner_id,nama,visibilitas", id: inFilter(groupIds) }),
    fetchRows("tempat", { select: "id,external_place_id,nama,alamat,lokasi,tipe_utama,is_publik,kecamatan,kecamatan_pusat", id: inFilter(placeIds) }),
    fetchRows("grup_anggota", { select: "grup_id,profile_id", profile_id: `eq.${userId}`, grup_id: inFilter(groupIds) }),
    fetchRows("blokir", { select: "pemblokir_id,diblokir_id", or: `(pemblokir_id.eq.${userId},diblokir_id.eq.${userId})` }),
    fetchRows("meja_peserta", { select: "meja_id,profile_id,checkin_at", meja_id: inFilter(mejaIds) }),
    input.minat.length > 0
      ? fetchRows("minat", { select: "id,nama", id: inFilter(input.minat) })
      : Promise.resolve([]),
  ]);

  const groups = parseRows(GrupRow, rawGroups);
  const places = parseRows(TempatRow, rawPlaces);
  const members = parseRows(AnggotaRow, rawMembers);
  const blocks = parseRows(BlockRow, rawBlocks);
  const participants = parseRows(PesertaRow, rawParticipants);
  const interests = parseRows(MinatRow, rawMinat);
  if (input.minat.length > 0 && interests.length === 0) return emptyResponse();
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const placeById = new Map(places.map((place) => [place.id, place]));
  const memberGroupIds = new Set(members.map((member) => member.grup_id));
  const blockedUserIds = new Set(blocks.map((block) => block.pemblokir_id === userId ? block.diblokir_id : block.pemblokir_id));
  const participantsByMeja = new Map<string, z.infer<typeof PesertaRow>[]>();
  for (const participant of participants) {
    const list = participantsByMeja.get(participant.meja_id) ?? [];
    list.push(participant);
    participantsByMeja.set(participant.meja_id, list);
  }
  const activeSegmentIds = [...new Set(candidateMeja.flatMap((row) => row.segmen_aktif_id ? [row.segmen_aktif_id] : []))];
  const rawSegments = activeSegmentIds.length > 0
    ? await fetchRows("meja_segmen", { select: "id,aktivitas,mulai_at", id: inFilter(activeSegmentIds) })
    : [];
  const segments = parseRows(SegmenRow, rawSegments);
  const activityById = new Map(segments.map((segment) => [segment.id, segment.aktivitas]));
  const activityTimeById = new Map(segments.map((segment) => [segment.id, segment.mulai_at]));
  const minatNames = interests.map((interest) => interest.nama);

  const titikByPlace = new Map<string, DiscoverMapResponse["titik"][number]>();
  const areaByKecamatan = new Map<string, DiscoverMapResponse["area"][number]>();

  for (const row of candidateMeja) {
    if (!matchesInterests(row, minatNames)) continue;
    const group = groupById.get(row.grup_id);
    const place = placeById.get(row.tempat_id);
    if (!group || !place) continue;

    const tableParticipants = participantsByMeja.get(row.id) ?? [];
    const involvesBlockedUser = blockedUserIds.has(row.host_id)
      || (row.cohost_id !== null && blockedUserIds.has(row.cohost_id))
      || tableParticipants.some((participant) => blockedUserIds.has(participant.profile_id));
    if (involvesBlockedUser) continue;

    const exactLocationAllowed = group.visibilitas === "publik"
      || group.owner_id === userId
      || memberGroupIds.has(group.id);
    const meja = MejaRingkasPeta.parse({
      id: row.id,
      grup: { id: group.id, nama: group.nama, visibilitas: group.visibilitas },
      mapel: row.mapel,
      topik: row.topik,
      mulaiRencana: row.mulai_rencana,
      selesaiRencana: row.selesai_rencana,
      status: row.status,
      aktivitasSekarang: row.segmen_aktif_id ? activityById.get(row.segmen_aktif_id) ?? null : null,
      aktifTerakhirAt: mostRecentTimestamp([
        row.jam_mulai_at,
        ...(row.segmen_aktif_id ? [activityTimeById.get(row.segmen_aktif_id) ?? null] : []),
        ...tableParticipants.map((participant) => participant.checkin_at),
      ]),
      jumlahGabung: tableParticipants.length,
      jumlahHadir: tableParticipants.filter((participant) => participant.checkin_at !== null).length,
    });

    if (exactLocationAllowed) {
      const exactPoint = pointFromGeography(place.lokasi);
      if (!exactPoint) continue;
      if (!isInBounds(exactPoint, input)) continue;
      const point = titikByPlace.get(place.id) ?? {
        tempatId: place.id,
        nama: place.nama,
        alamat: place.alamat,
        lokasi: exactPoint,
        meja: [],
      };
      point.meja.push(meja);
      titikByPlace.set(place.id, point);
      continue;
    }

    const center = pointFromGeography(place.kecamatan_pusat);
    if (!center || !isInBounds(center, input)) continue;
    const kecamatanKey = place.kecamatan.toLocaleLowerCase("id");
    const area = areaByKecamatan.get(kecamatanKey) ?? {
      kecamatan: place.kecamatan,
      label: "",
      pusat: center,
      jumlahMeja: 0,
      meja: [],
    };
    area.meja.push(meja);
    area.jumlahMeja += 1;
    area.label = `Area ${area.kecamatan} · ${area.jumlahMeja} Meja privat`;
    areaByKecamatan.set(kecamatanKey, area);
  }

  return {
    titik: [...titikByPlace.values()],
    area: [...areaByKecamatan.values()],
  };
}

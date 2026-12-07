import "server-only";
import { z } from "zod";
import { DaftarQuery, DaftarRespons } from "@/contracts/discover";
import { MejaRingkas } from "@/contracts/meja";
import { GrupRingkas } from "@/contracts/grup";
import { LokasiMeja } from "@/contracts/tempat";
import { LatLng } from "@/contracts/common";
import {
  AnggotaRow,
  BlockRow,
  GrupRow,
  MejaRow,
  MinatRow,
  PesertaRow,
  SegmenRow,
  TempatRow,
  fetchRows,
  inFilter,
  matchesInterests,
  matchesTime,
  mostRecentTimestamp,
  parseRows,
  pointFromGeography,
  timeRange,
} from "@/lib/discover-map";

const PAGE_SIZE = 20;
const CandidateQuery = {
  select: "id,grup_id,tempat_id,host_id,cohost_id,mapel,topik,jam_mulai_at,mulai_rencana,selesai_rencana,status,segmen_aktif_id",
  limit: "1000",
};

type Candidate = {
  grupId: string;
  meja: z.infer<typeof MejaRingkas>;
  distance: number | null;
  approximate: boolean;
};

function normalizeText(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("id").trim();
}

function distanceInMeters(from: z.infer<typeof LatLng>, to: z.infer<typeof LatLng>): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latDistance = radians(to.lat - from.lat);
  const lngDistance = radians(to.lng - from.lng);
  const a = Math.sin(latDistance / 2) ** 2
    + Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(lngDistance / 2) ** 2;
  const bounded = Math.min(1, Math.max(0, a));
  return Math.round(6_371_000 * 2 * Math.atan2(Math.sqrt(bounded), Math.sqrt(1 - bounded)));
}

function compareCandidates(left: Candidate, right: Candidate): number {
  if (left.distance !== null && right.distance !== null && left.distance !== right.distance) {
    return left.distance - right.distance;
  }
  if (left.distance !== null && right.distance === null) return -1;
  if (left.distance === null && right.distance !== null) return 1;
  return Date.parse(left.meja.mulaiRencana) - Date.parse(right.meja.mulaiRencana);
}

export async function loadDiscoverList(
  input: z.infer<typeof DaftarQuery>,
  userId: string,
): Promise<z.infer<typeof DaftarRespons>> {
  const range = timeRange(input.waktu, new Date());
  const filters: Record<string, string> = { ...CandidateQuery };
  const liveStatuses = "berlangsung,istirahat,jeda";
  if (input.waktu === "sekarang") {
    filters.status = `in.(${liveStatuses})`;
  } else {
    filters.or = `(and(status.eq.terjadwal,mulai_rencana.gte.${range.start.toISOString()},mulai_rencana.lt.${range.end.toISOString()}),status.in.(${liveStatuses}))`;
  }

  const rawMeja = await fetchRows("meja", filters);
  const candidates = parseRows(MejaRow, rawMeja).filter((row) => matchesTime(row, input.waktu, range));
  if (candidates.length === 0) return { data: [], nextCursor: null };

  const groupIds = [...new Set(candidates.map((row) => row.grup_id))];
  const placeIds = [...new Set(candidates.map((row) => row.tempat_id))];
  const mejaIds = candidates.map((row) => row.id);
  const [rawGroups, rawPlaces, rawMembers, rawBlocks, rawParticipants, rawMinat] = await Promise.all([
    fetchRows("grup", { select: "id,owner_id,nama,visibilitas", id: inFilter(groupIds) }),
    fetchRows("tempat", {
      select: "id,external_place_id,nama,alamat,lokasi,tipe_utama,is_publik,kecamatan,kecamatan_pusat",
      id: inFilter(placeIds),
    }),
    fetchRows("grup_anggota", { select: "grup_id,profile_id", grup_id: inFilter(groupIds), limit: "1000" }),
    fetchRows("blokir", { select: "pemblokir_id,diblokir_id", or: `(pemblokir_id.eq.${userId},diblokir_id.eq.${userId})` }),
    fetchRows("meja_peserta", { select: "meja_id,profile_id,checkin_at", meja_id: inFilter(mejaIds), limit: "1000" }),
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
  if (input.minat.length > 0 && interests.length === 0) return { data: [], nextCursor: null };
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const placeById = new Map(places.map((place) => [place.id, place]));
  const memberGroupIds = new Set(members.filter((member) => member.profile_id === userId).map((member) => member.grup_id));
  const memberCountByGroup = new Map<string, number>();
  for (const member of members) memberCountByGroup.set(member.grup_id, (memberCountByGroup.get(member.grup_id) ?? 0) + 1);
  const blockedUserIds = new Set(blocks.map((block) => block.pemblokir_id === userId ? block.diblokir_id : block.pemblokir_id));
  const participantsByMeja = new Map<string, z.infer<typeof PesertaRow>[]>();
  for (const participant of participants) {
    const list = participantsByMeja.get(participant.meja_id) ?? [];
    list.push(participant);
    participantsByMeja.set(participant.meja_id, list);
  }
  const activeSegmentIds = [...new Set(candidates.flatMap((row) => row.segmen_aktif_id ? [row.segmen_aktif_id] : []))];
  const rawSegments = activeSegmentIds.length > 0
    ? await fetchRows("meja_segmen", { select: "id,aktivitas,mulai_at", id: inFilter(activeSegmentIds) })
    : [];
  const segments = parseRows(SegmenRow, rawSegments);
  const activityById = new Map(segments.map((segment) => [segment.id, segment.aktivitas]));
  const activityTimeById = new Map(segments.map((segment) => [segment.id, segment.mulai_at]));
  const minatNames = interests.map((interest) => interest.nama);
  const origin = input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : null;
  const areaTerm = input.area ? normalizeText(input.area) : null;
  const results: Candidate[] = [];

  for (const row of candidates) {
    if (!matchesInterests(row, minatNames)) continue;
    const group = groupById.get(row.grup_id);
    const place = placeById.get(row.tempat_id);
    if (!group || !place) continue;
    if (areaTerm && !normalizeText(`${place.kecamatan} ${place.alamat}`).includes(areaTerm)) continue;

    const tableParticipants = participantsByMeja.get(row.id) ?? [];
    const involvesBlockedUser = blockedUserIds.has(row.host_id)
      || (row.cohost_id !== null && blockedUserIds.has(row.cohost_id))
      || tableParticipants.some((participant) => blockedUserIds.has(participant.profile_id));
    if (involvesBlockedUser) continue;

    const exactLocationAllowed = group.visibilitas === "publik"
      || group.owner_id === userId
      || memberGroupIds.has(group.id);
    const exactPoint = pointFromGeography(place.lokasi);
    const areaPoint = pointFromGeography(place.kecamatan_pusat);
    if (exactLocationAllowed && !exactPoint) continue;
    if (!exactLocationAllowed && !areaPoint) continue;
    const selectedPoint = exactLocationAllowed ? exactPoint : areaPoint;
    if (!selectedPoint) continue;

    const lokasi = exactLocationAllowed
      ? LokasiMeja.parse({
          tingkat: "persis",
          tempat: {
            id: place.id,
            placeId: place.external_place_id,
            nama: place.nama,
            alamat: place.alamat,
            lokasi: selectedPoint,
            tipeUtama: place.tipe_utama,
            isPublik: place.is_publik,
            kecamatan: place.kecamatan,
          },
        })
      : LokasiMeja.parse({
          tingkat: "area",
          area: {
            kecamatan: place.kecamatan,
            label: `Area ${place.kecamatan}`,
            pusat: selectedPoint,
          },
        });
    const meja = MejaRingkas.parse({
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
      lokasi,
    });
    results.push({
      grupId: group.id,
      meja,
      distance: origin ? distanceInMeters(origin, selectedPoint) : null,
      approximate: !exactLocationAllowed,
    });
  }

  results.sort(compareCandidates);
  const offset = Number(input.cursor ?? "0");
  const page = results.slice(offset, offset + PAGE_SIZE);
  type GroupListRow = z.infer<typeof DaftarRespons>["data"][number];
  const groupResults = new Map<string, GroupListRow>();
  for (const result of page) {
    const group = groupById.get(result.grupId);
    if (!group) continue;
    const entry = groupResults.get(result.grupId) ?? {
      grup: GrupRingkas.parse({
        id: group.id,
        nama: group.nama,
        fotoUrl: null,
        visibilitas: group.visibilitas,
        jumlahAnggota: memberCountByGroup.get(group.id) ?? 0,
      }),
      meja: [],
    };
    entry.meja.push({
      ...result.meja,
      jarakMeter: result.distance,
      jarakPerkiraan: result.approximate,
    });
    groupResults.set(result.grupId, entry);
  }

  return {
    data: [...groupResults.values()],
    nextCursor: offset + page.length < results.length ? String(offset + page.length) : null,
  };
}

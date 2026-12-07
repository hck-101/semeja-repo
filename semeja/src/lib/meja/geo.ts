// Ubah kolom geography(Point) dari Supabase menjadi { lat, lng }
import type { LatLng } from "@/contracts";

// PostgREST bisa mengirim titik sebagai hex EWKB ("0101000020E6...") atau GeoJSON ({ coordinates: [lng, lat] })
export function keLatLng(nilai: unknown): LatLng | null {
  if (!nilai) return null;
  if (typeof nilai === "object" && "coordinates" in nilai) {
    const [lng, lat] = (nilai as { coordinates: [number, number] }).coordinates;
    return { lat, lng };
  }
  if (typeof nilai === "string") return dariEwkbHex(nilai);
  return null;
}

// Format EWKB titik: 1 byte urutan byte, 4 byte tipe (+ 4 byte SRID jika ada), lalu x (lng) dan y (lat) double
function dariEwkbHex(hex: string): LatLng | null {
  const bytes = new Uint8Array(hex.match(/../g)?.map((b) => parseInt(b, 16)) ?? []);
  if (bytes.length < 21) return null;
  const view = new DataView(bytes.buffer);
  const littleEndian = view.getUint8(0) === 1;
  const tipe = view.getUint32(1, littleEndian);
  const adaSrid = (tipe & 0x20000000) !== 0;
  const awal = adaSrid ? 9 : 5;
  return { lng: view.getFloat64(awal, littleEndian), lat: view.getFloat64(awal + 8, littleEndian) };
}

import type * as Leaflet from "leaflet";
import { lokasiContoh } from "../_meja/meja-contoh";

type Posisi = [x: number, y: number];

const ruasJalan: Posisi[][] = [
  [[-55, 24], [-29, 18], [-12, 24], [8, 21], [24, 11], [48, 9]],
  [[-49, -13], [-27, -17], [-9, -6], [0, 0], [22, 2], [48, -7]],
  [[-45, -32], [-24, -27], [-6, -28], [11, -36], [46, -26]],
  [[-28, 44], [-24, 18], [-23, 4], [-21, -13], [-24, -27], [-32, -47]],
  [[-6, 45], [-11, 24], [-5, 10], [0, 0], [-3, -13], [-6, -28], [-4, -44]],
  [[24, 41], [17, 25], [24, 11], [19, -11], [13, -23], [11, -36], [19, -48]],
  [[-45, 0], [-35, 3], [-23, 4], [-5, 10], [11, 7], [19, -11], [38, -14]],
  [[-36, 34], [-24, 31], [-4, 34], [12, 34], [34, 27]],
  [[-41, -22], [-24, -21], [-14, -15], [-3, -13], [9, -17], [21, -22]],
  [[-35, 29], [-32, 6], [-33, -15], [-35, -31]],
  [[9, 40], [8, 21], [11, 7], [8, -5], [9, -17], [0, -30]],
  [[34, 31], [32, 15], [34, 1], [38, -14], [35, -28]],
];

const ruangHijau: Posisi[][] = [
  [[-31, 19], [-25, 20], [-26, 8], [-30, 8]],
  [[-19, 17], [-11, 19], [-13, 12], [-20, 7]],
  [[-19, -18], [-14, -17], [-9, -24], [-20, -25]],
  [[3, -11], [7, -9], [7, -16], [1, -17]],
  [[22, -13], [34, -16], [32, -23], [27, -23]],
  [[24, 27], [29, 28], [28, 14], [25, 15]],
];

function koordinat([x, y]: Posisi): Leaflet.LatLngTuple {
  return [lokasiContoh.lat + y / 1000, lokasiContoh.lng + x / 1000];
}

export function gambarPetaContoh(map: Leaflet.Map, L: typeof Leaflet) {
  const pane = map.createPane("peta-ilustrasi");
  pane.style.zIndex = "300";
  pane.style.pointerEvents = "none";
  map.getContainer().classList.add("leaflet-map-preview");

  const dekorasi = { pane: "peta-ilustrasi", interactive: false };
  for (const blok of ruangHijau) {
    L.polygon(blok.map(koordinat), { ...dekorasi, className: "preview-map-block", weight: 1, fillOpacity: 0.68 }).addTo(map);
  }
  const aliran: Posisi[] = [[-32, 53], [-29, 31], [-18, 15], [-12, 1], [-16, -10], [-8, -22], [5, -31], [5, -54]];
  L.polyline(aliran.map(koordinat), { ...dekorasi, className: "preview-map-water-edge", opacity: 0.85, weight: 12 }).addTo(map);
  L.polyline(aliran.map(koordinat), { ...dekorasi, className: "preview-map-water", opacity: 0.8, weight: 6 }).addTo(map);
  ruasJalan.forEach((ruas, index) => {
    const points = ruas.map(koordinat);
    const utama = index < 6;
    L.polyline(points, { ...dekorasi, className: "preview-map-road-edge", opacity: 0.9, weight: utama ? 10 : 5 }).addTo(map);
    L.polyline(points, { ...dekorasi, className: utama ? "preview-map-main-road" : "preview-map-road", opacity: 0.95, weight: utama ? 6 : 2 }).addTo(map);
  });
}

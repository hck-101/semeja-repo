"use client";

import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import { MarkerClusterGroup } from "leaflet.markercluster";
import type { PetaRespons } from "@/contracts/discover";
import type { LatLng } from "@/contracts/common";
import "./leaflet-map.css";

type Bounds = { swLat: number; swLng: number; neLat: number; neLng: number };
type Props = {
  data: PetaRespons | null;
  initialZoom?: number;
  setupBasemap?: (map: L.Map, api: typeof L) => void;
  focusLocation: LatLng | null;
  sesuaikanDenganHasil?: boolean;
  onBoundsChange?: (bounds: Bounds) => void;
  onSelectPlace: (point: PetaRespons["titik"][number]) => void;
  onSelectArea: (area: PetaRespons["area"][number]) => void;
};

const DEFAULT_CENTER: LatLng = { lat: -6.2615, lng: 106.8106 };
const ZOOM_MIN_JELAJAH = 10;

function createCountIcon(count: number): L.DivIcon {
  return L.divIcon({
    className: "discover-pin",
    html: `<span class="discover-pin__count">${count}</span>`,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  });
}

function emitBounds(map: L.Map, callback: (bounds: Bounds) => void) {
  const bounds = map.getBounds();
  const southWest = bounds.getSouthWest();
  const northEast = bounds.getNorthEast();
  callback({
    swLat: southWest.lat,
    swLng: southWest.lng,
    neLat: northEast.lat,
    neLng: northEast.lng,
  });
}

function activateAreaOnKeyboard(event: KeyboardEvent, onSelect: () => void) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  onSelect();
}

export default function DiscoverMapCanvas({ data, focusLocation, sesuaikanDenganHasil, initialZoom = 12, setupBasemap, onBoundsChange, onSelectPlace, onSelectArea }: Props) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerClusterRef = useRef<MarkerClusterGroup | null>(null);
  const areaLayerRef = useRef<L.LayerGroup | null>(null);
  const boundsCallbackRef = useRef(onBoundsChange);
  const placeCallbackRef = useRef(onSelectPlace);
  const areaCallbackRef = useRef(onSelectArea);

  useEffect(() => {
    boundsCallbackRef.current = onBoundsChange;
    placeCallbackRef.current = onSelectPlace;
    areaCallbackRef.current = onSelectArea;
  }, [onBoundsChange, onSelectArea, onSelectPlace]);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    const map = L.map(element, { center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], zoom: initialZoom, minZoom: ZOOM_MIN_JELAJAH, maxZoom: 19, zoomControl: false });
    if (setupBasemap) {
      setupBasemap(map, L);
    } else {
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; Kontributor OpenStreetMap",
      }).addTo(map);
    }
    L.control.zoom({ position: "bottomright", zoomInTitle: "Perbesar peta", zoomOutTitle: "Perkecil peta" }).addTo(map);

    const clusters = new MarkerClusterGroup({
      maxClusterRadius: 52,
      clusterLabel: (cluster) => `${cluster.getChildCount()} titik tempat`,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
    });
    const areaLayers = L.layerGroup();
    // MarkerCluster's declarations target Leaflet 2, but its runtime also supports Leaflet 1.
    map.addLayer(clusters as unknown as L.Layer);
    areaLayers.addTo(map);
    mapRef.current = map;
    markerClusterRef.current = clusters;
    areaLayerRef.current = areaLayers;

    const handleMoveEnd = () => {
      const callback = boundsCallbackRef.current;
      if (callback) emitBounds(map, callback);
    };
    map.on("moveend", handleMoveEnd);
    map.whenReady(handleMoveEnd);

    return () => {
      map.off("moveend", handleMoveEnd);
      map.remove();
      mapRef.current = null;
      markerClusterRef.current = null;
      areaLayerRef.current = null;
    };
  }, [initialZoom, setupBasemap]);

  useEffect(() => {
    const clusters = markerClusterRef.current;
    const areaLayers = areaLayerRef.current;
    if (!clusters || !areaLayers) return;
    clusters.clearLayers();
    areaLayers.clearLayers();
    if (!data) return;

    for (const point of data.titik) {
      const label = `${point.nama}, ${point.meja.length} Meja`;
      const marker = L.marker([point.lokasi.lat, point.lokasi.lng], {
        icon: createCountIcon(point.meja.length),
        title: label,
        alt: label,
        keyboard: true,
        riseOnHover: true,
      });
      marker.on("add", () => marker.getElement()?.setAttribute("aria-label", label));
      marker.on("click", () => placeCallbackRef.current(point));
      clusters.addLayer(marker);
    }

    for (const area of data.area) {
      const label = `${area.label} · ${area.jumlahMeja} Meja privat`;
      const circle = L.circle([area.pusat.lat, area.pusat.lng], {
        radius: 420,
        className: "discover-area-shape",
        weight: 2,
        dashArray: "5 4",
        fillOpacity: 0.28,
      });
      const selectArea = () => areaCallbackRef.current(area);
      circle.on("click", selectArea);
      const tooltip = document.createElement("span");
      tooltip.textContent = area.label;
      circle.bindTooltip(tooltip, { permanent: true, direction: "center", className: "discover-area-label" });
      areaLayers.addLayer(circle);

      const path = circle.getElement();
      if (path) {
        path.setAttribute("tabindex", "0");
        path.setAttribute("role", "button");
        path.setAttribute("aria-label", label);
        path.addEventListener("keydown", (event) => {
          if (event instanceof KeyboardEvent) activateAreaOnKeyboard(event, selectArea);
        });
      }
    }
  }, [data, initialZoom, setupBasemap]);

  useEffect(() => {
    if (!focusLocation || !mapRef.current) return;
    mapRef.current.flyTo([focusLocation.lat, focusLocation.lng], 14, { duration: 0.6 });
  }, [focusLocation, initialZoom, setupBasemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!sesuaikanDenganHasil) {
      map.setMinZoom(ZOOM_MIN_JELAJAH);
      return;
    }
    if (!data) return;

    const lokasi = [...data.titik.map(({ lokasi }) => lokasi), ...data.area.map(({ pusat }) => pusat)];
    if (lokasi.length === 0) return;
    map.setMinZoom(2);
    map.fitBounds(L.latLngBounds(lokasi.map(({ lat, lng }) => L.latLng(lat, lng))), {
      padding: [28, 28], maxZoom: 14, animate: false,
    });
  }, [data, initialZoom, sesuaikanDenganHasil, setupBasemap]);

  return <div ref={elementRef} className="leaflet-map-canvas" role="application" aria-label="Peta lokasi Meja" />;
}

"use client";

import { useEffect, useRef } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import "leaflet.markercluster/dist/MarkerCluster.Default.css";
import "leaflet.markercluster";
import { DiscoverMapResponse } from "@/contracts/discover";
import type { LatLng } from "@/contracts/common";
import "./leaflet-map.css";

type Bounds = { swLat: number; swLng: number; neLat: number; neLng: number };
type Props = {
  data: DiscoverMapResponse | null;
  focusLocation: LatLng | null;
  onBoundsChange: (bounds: Bounds) => void;
  onSelectPlace: (point: DiscoverMapResponse["titik"][number]) => void;
  onSelectArea: (area: DiscoverMapResponse["area"][number]) => void;
};

const DEFAULT_CENTER: LatLng = { lat: -6.2615, lng: 106.8106 };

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

export default function DiscoverMapCanvas({ data, focusLocation, onBoundsChange, onSelectPlace, onSelectArea }: Props) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerClusterRef = useRef<L.MarkerClusterGroup | null>(null);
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

    const map = L.map(element, { center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], zoom: 12, zoomControl: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);

    const clusters = L.markerClusterGroup({
      maxClusterRadius: 52,
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
    });
    const areaLayers = L.layerGroup();
    clusters.addTo(map);
    areaLayers.addTo(map);
    mapRef.current = map;
    markerClusterRef.current = clusters;
    areaLayerRef.current = areaLayers;

    const handleMoveEnd = () => emitBounds(map, boundsCallbackRef.current);
    map.on("moveend", handleMoveEnd);
    map.whenReady(handleMoveEnd);

    return () => {
      map.off("moveend", handleMoveEnd);
      map.remove();
      mapRef.current = null;
      markerClusterRef.current = null;
      areaLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const clusters = markerClusterRef.current;
    const areaLayers = areaLayerRef.current;
    if (!clusters || !areaLayers) return;
    clusters.clearLayers();
    areaLayers.clearLayers();
    if (!data) return;

    for (const point of data.titik) {
      const marker = L.marker([point.lokasi.lat, point.lokasi.lng], {
        icon: createCountIcon(point.meja.length),
        title: `${point.nama}, ${point.meja.length} Meja`,
        alt: `${point.nama}, ${point.meja.length} Meja`,
        keyboard: true,
        riseOnHover: true,
      });
      marker.on("click", () => placeCallbackRef.current(point));
      clusters.addLayer(marker);
    }

    for (const area of data.area) {
      const label = `Area ${area.kecamatan} · ${area.jumlahMeja} Meja privat`;
      const circle = L.circle([area.pusat.lat, area.pusat.lng], {
        radius: 420,
        color: "#5b4778",
        weight: 2,
        dashArray: "5 4",
        fillColor: "#cbb7ed",
        fillOpacity: 0.28,
      });
      const selectArea = () => areaCallbackRef.current(area);
      circle.on("click", selectArea);
      circle.bindTooltip(label, { permanent: true, direction: "center", className: "discover-area-label" });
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
  }, [data]);

  useEffect(() => {
    if (!focusLocation || !mapRef.current) return;
    mapRef.current.flyTo([focusLocation.lat, focusLocation.lng], 14, { duration: 0.6 });
  }, [focusLocation]);

  return <div ref={elementRef} className="leaflet-map-canvas" role="application" aria-label="Peta lokasi Meja" />;
}

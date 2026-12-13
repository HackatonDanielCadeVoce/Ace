"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import type * as LeafletNs from "leaflet";
import type { MobileSimulationOutput } from "@/lib/engine-client";
import type { PublicMapArea, PublicMapShelter } from "@/lib/public-map";

export type MapLayerId = "areas" | "shelters" | "alerts" | "simulation";

interface InteractivePelotasMapProps {
  areas: PublicMapArea[];
  shelters: PublicMapShelter[];
  simulation: MobileSimulationOutput | null;
  activeLayer: MapLayerId;
}

function areaStyle(category: string): LeafletNs.PathOptions {
  switch (category) {
    case "vento_previsto":
      return {
        color: "#1D4ED8",
        fillColor: "#BFDBFE",
        fillOpacity: 0.42,
        weight: 2.5,
      };
    case "area_atingida":
      return {
        color: "#B91C1C",
        fillColor: "#FECACA",
        fillOpacity: 0.48,
        weight: 2.5,
      };
    case "risco_geologico":
      return {
        color: "#9A3412",
        fillColor: "#FED7AA",
        fillOpacity: 0.45,
        weight: 2.5,
      };
    default:
      return {
        color: "#B34700",
        fillColor: "#F3C7A6",
        fillOpacity: 0.48,
        weight: 2.5,
      };
  }
}

export function InteractivePelotasMap({
  areas,
  shelters,
  simulation,
  activeLayer,
}: InteractivePelotasMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNs.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNs | null>(null);
  const overlayRef = useRef<LeafletNs.LayerGroup | null>(null);
  const rendererRef = useRef<LeafletNs.Canvas | null>(null);
  const latestPropsRef = useRef<InteractivePelotasMapProps>({
    areas,
    shelters,
    simulation,
    activeLayer,
  });
  latestPropsRef.current = { areas, shelters, simulation, activeLayer };

  useEffect(() => {
    let active = true;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [-31.7654, -52.3376],
        zoom: 12,
        zoomControl: true,
      });

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const overlay = L.layerGroup().addTo(map);
      leafletRef.current = L;
      mapRef.current = map;
      overlayRef.current = overlay;

      renderLayers(L, map, overlay, rendererRef, latestPropsRef.current);
    }

    void init();

    return () => {
      active = false;
      rendererRef.current?.remove();
      rendererRef.current = null;
      overlayRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!L || !map || !overlay) return;
    renderLayers(L, map, overlay, rendererRef, {
      areas,
      shelters,
      simulation,
      activeLayer,
    });
  }, [areas, shelters, simulation, activeLayer]);

  return (
    <div
      aria-label="Mapa interativo de Pelotas (OpenStreetMap e camadas oficiais)"
      className="leaflet-map-host"
      ref={containerRef}
    />
  );
}

function renderLayers(
  L: typeof LeafletNs,
  map: LeafletNs.Map,
  overlay: LeafletNs.LayerGroup,
  rendererRef: { current: LeafletNs.Canvas | null },
  data: InteractivePelotasMapProps,
) {
  overlay.clearLayers();
  rendererRef.current?.remove();
  rendererRef.current = null;

  const bounds = L.latLngBounds([]);

  for (const area of data.areas) {
    const geo = area.geometry as unknown as GeoJSON.Geometry;
    const feature: GeoJSON.Feature = {
      type: "Feature",
      properties: { name: area.name, category: area.category },
      geometry: geo,
    };
    const layer = L.geoJSON(feature, {
      style: () => areaStyle(area.category),
      pointToLayer: (_feat, latlng) =>
        L.circleMarker(latlng, {
          radius: 7,
          color: "#FFFFFF",
          weight: 2,
          fillColor: areaStyle(area.category).color ?? "#B34700",
          fillOpacity: 0.9,
        }),
    });
    layer.bindPopup(
      `<strong>${escapeHtml(area.name)}</strong><br/>${escapeHtml(area.category)}`,
    );
    layer.addTo(overlay);
    if ("getBounds" in layer && typeof layer.getBounds === "function") {
      const b = layer.getBounds();
      if (b.isValid()) bounds.extend(b);
    }
  }

  for (const shelter of data.shelters) {
    const coords = shelter.geometry.coordinates;
    if (
      shelter.geometry.type === "Point" &&
      Array.isArray(coords) &&
      coords.length >= 2 &&
      typeof coords[0] === "number" &&
      typeof coords[1] === "number"
    ) {
      const latlng: LeafletNs.LatLngExpression = [coords[1], coords[0]];
      const marker = L.circleMarker(latlng, {
        radius: 8,
        color: "#FFFFFF",
        weight: 2,
        fillColor: "#0B4F9C",
        fillOpacity: 0.95,
      });
      marker.bindPopup(
        `<strong>${escapeHtml(shelter.name)}</strong><br/>${escapeHtml(shelter.neighborhood ?? shelter.municipality)}`,
      );
      marker.addTo(overlay);
      bounds.extend(latlng);
    }
  }

  if (data.activeLayer === "simulation" && data.simulation) {
    const pane =
      map.getPane("sim-mancha") ?? map.createPane("sim-mancha");
    pane.style.zIndex = "399";
    const canvas = L.canvas({ pane: "sim-mancha" });
    rendererRef.current = canvas;

    const halfLat = Math.abs(data.simulation.mancha.dlat) / 2;
    const halfLon = Math.abs(data.simulation.mancha.dlon) / 2;
    for (const [lat, lon, depth] of data.simulation.mancha.cells) {
      const rect = L.rectangle(
        [
          [lat - halfLat, lon - halfLon],
          [lat + halfLat, lon + halfLon],
        ],
        {
          renderer: canvas,
          interactive: false,
          stroke: false,
          fillColor: depth >= 0.5 ? "#1D4ED8" : "#38BDF8",
          fillOpacity: 0.65,
        },
      );
      rect.addTo(overlay);
      bounds.extend([lat, lon]);
    }

    for (const road of data.simulation.vias) {
      if (road.situacao === "open" || road.coords.length < 2) continue;
      const line = L.polyline(road.coords, {
        color: road.situacao === "blocked" ? "#B91C1C" : "#D97706",
        weight: 3,
        dashArray: road.situacao === "blocked" ? "8 4" : "2 4",
      });
      line.bindTooltip(
        `${road.nome} (${road.situacao === "blocked" ? "Bloqueada" : "Alerta"})`,
      );
      line.addTo(overlay);
    }
  }

  if (bounds.isValid()) {
    map.fitBounds(bounds, { padding: [24, 24], maxZoom: 14, animate: false });
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

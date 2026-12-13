"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useRef } from "react";
import type * as LeafletNs from "leaflet";

import type {
  AILogisticsPlanDto,
  EnginePlumeDto,
  EngineShelterRefDto,
  EngineSimulationResult,
  HazardMode,
  SgbSectorItemDto,
} from "@/lib/engine-client";
import type { PublicMapArea, PublicMapShelter } from "@/lib/public-map";

export type MapLensId =
  | "scenario"
  | "vulnerability"
  | "recurrence"
  | "risk"
  | "population";

export type BasemapMode = "osm-dark" | "satellite" | "osm" | "topo";

export type ZoomPresetKey = "urban" | "laranjal" | "z3";

export interface MapLayerVisibility {
  plume: boolean;
  heatmap: boolean;
  effects: boolean;
  routes: boolean;
  graph: boolean;
  sectors: boolean;
  shelters: boolean;
  publicAreas: boolean;
}

interface PredictiveMapCanvasProps {
  boundaryGeojson: Record<string, unknown>;
  sgbGeojson: Record<string, unknown>;
  sgbItems: SgbSectorItemDto[];
  simulation: EngineSimulationResult;
  aiPlan: AILogisticsPlanDto | null;
  engineShelters: EngineShelterRefDto[];
  publicAreas: PublicMapArea[];
  publicShelters: PublicMapShelter[];
  hazardMode: HazardMode;
  windKmh: number;
  mapLens: MapLensId;
  basemapMode: BasemapMode;
  visibility: MapLayerVisibility;
  selectedSectorId: string;
  cinemaMode: boolean;
  zoomTrigger: { preset: ZoomPresetKey; seq: number } | null;
  flyToSectorTrigger: { id: string; seq: number } | null;
  onSelectSector: (sectorId: string, openDossier: boolean) => void;
}

interface PlumeLayerInstance extends LeafletNs.Layer {
  setData(plume: EnginePlumeDto | null | undefined): void;
}

interface HeatmapPoint {
  lat: number;
  lon: number;
  exposed: number;
}

interface HeatmapLayerInstance extends LeafletNs.Layer {
  setData(points: HeatmapPoint[]): void;
}

const ZOOM_PRESETS: Record<ZoomPresetKey, [[number, number], number]> = {
  urban: [[-31.745, -52.31], 12],
  laranjal: [[-31.766, -52.232], 14],
  z3: [[-31.699, -52.155], 14],
};

function fmtInt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Math.round(Number(n)).toLocaleString("pt-BR");
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function createFloodPlumeLayer(L: typeof LeafletNs): PlumeLayerInstance {
  const Cls = L.Layer.extend({
    initialize() {
      this._cells = [] as [number, number, number, number][];
      this._dlat = 0.003;
      this._dlon = 0.003;
    },
    setData(plume: EnginePlumeDto | null | undefined) {
      this._cells = plume?.cells || [];
      this._dlat = plume?.dlat || 0.003;
      this._dlon = plume?.dlon || 0.003;
      this._redraw();
    },
    onAdd(map: LeafletNs.Map) {
      this._map = map;
      this._canvas = L.DomUtil.create("canvas", "leaflet-zoom-animated");
      this._canvas.style.pointerEvents = "none";
      this._canvas.style.position = "absolute";
      map.getPanes().overlayPane.appendChild(this._canvas);
      map.on("moveend zoomend resize", this._redraw, this);
      this._redraw();
    },
    onRemove(map: LeafletNs.Map) {
      if (this._canvas) L.DomUtil.remove(this._canvas);
      map.off("moveend zoomend resize", this._redraw, this);
    },
    _redraw() {
      if (!this._map || !this._canvas) return;
      const size = this._map.getSize();
      L.DomUtil.setPosition(
        this._canvas,
        this._map.containerPointToLayerPoint([0, 0]),
      );
      this._canvas.width = size.x;
      this._canvas.height = size.y;
      const ctx = this._canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size.x, size.y);
      if (!this._cells.length) return;

      const pA = this._map.latLngToContainerPoint([-31.74, -52.28]);
      const pB = this._map.latLngToContainerPoint([
        -31.74 - this._dlat,
        -52.28 + this._dlon,
      ]);
      const hexR = Math.max(
        4.5,
        Math.max(Math.abs(pB.x - pA.x), Math.abs(pB.y - pA.y)) * 0.72,
      );

      for (const [lat, lon, depth, src] of this._cells) {
        const pt = this._map.latLngToContainerPoint([lat, lon]);
        if (
          pt.x < -40 ||
          pt.y < -40 ||
          pt.x > size.x + 40 ||
          pt.y > size.y + 40
        ) {
          continue;
        }
        const t = Math.min(1, depth / 1.8);
        const grad = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, hexR * 1.9);
        if (src === 1) {
          grad.addColorStop(0, `rgba(168,85,247,${0.42 + t * 0.3})`);
          grad.addColorStop(1, "rgba(168,85,247,0)");
        } else {
          const r = Math.round(56 - t * 44);
          const g = Math.round(189 - t * 115);
          const b = Math.round(248 - t * 28);
          grad.addColorStop(0, `rgba(${r},${g},${b},${0.42 + t * 0.38})`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, hexR * 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const [lat, lon, depth, src] of this._cells) {
        const pt = this._map.latLngToContainerPoint([lat, lon]);
        if (
          pt.x < -30 ||
          pt.y < -30 ||
          pt.x > size.x + 30 ||
          pt.y > size.y + 30
        ) {
          continue;
        }
        const t = Math.min(1, depth / 1.6);
        ctx.fillStyle =
          src === 1
            ? `rgba(192,132,252,${0.32 + t * 0.42})`
            : depth >= 1.1
              ? `rgba(29,78,216,${0.58 + t * 0.22})`
              : depth >= 0.45
                ? `rgba(14,165,233,${0.48 + t * 0.22})`
                : `rgba(103,232,249,${0.34 + t * 0.22})`;
        ctx.strokeStyle = "rgba(224,242,254,0.22)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const x = pt.x + hexR * 0.82 * Math.cos(ang);
          const y = pt.y + hexR * 0.82 * Math.sin(ang);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    },
  });

  return new (Cls as unknown as new () => PlumeLayerInstance)();
}

function createHeatmapLayer(L: typeof LeafletNs): HeatmapLayerInstance {
  const Cls = L.Layer.extend({
    initialize() {
      this._points = [] as HeatmapPoint[];
    },
    setData(points: HeatmapPoint[]) {
      this._points = points || [];
      this._redraw();
    },
    onAdd(map: LeafletNs.Map) {
      this._map = map;
      this._canvas = L.DomUtil.create("canvas", "leaflet-zoom-animated");
      this._canvas.style.pointerEvents = "none";
      this._canvas.style.position = "absolute";
      map.getPanes().overlayPane.appendChild(this._canvas);
      map.on("moveend zoomend resize", this._redraw, this);
      this._redraw();
    },
    onRemove(map: LeafletNs.Map) {
      if (this._canvas) L.DomUtil.remove(this._canvas);
      map.off("moveend zoomend resize", this._redraw, this);
    },
    _redraw() {
      if (!this._map || !this._canvas) return;
      const size = this._map.getSize();
      L.DomUtil.setPosition(
        this._canvas,
        this._map.containerPointToLayerPoint([0, 0]),
      );
      this._canvas.width = size.x;
      this._canvas.height = size.y;
      const ctx = this._canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size.x, size.y);
      const zs = Math.max(0.65, Math.min(1.6, (this._map.getZoom() - 9) * 0.32));
      for (const p of this._points) {
        if (!p.exposed || p.exposed <= 0) continue;
        const pt = this._map.latLngToContainerPoint([p.lat, p.lon]);
        const intensity = Math.min(1, p.exposed / 9000);
        const r = (32 + intensity * 68) * zs;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, r);
        grad.addColorStop(0, `rgba(239,68,68,${0.36 + intensity * 0.34})`);
        grad.addColorStop(0.5, `rgba(249,115,22,${0.2 + intensity * 0.2})`);
        grad.addColorStop(1, "rgba(245,158,11,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  });

  return new (Cls as unknown as new () => HeatmapLayerInstance)();
}

function computeSectorStyle(
  sectorId: string,
  props: {
    sgbItems: SgbSectorItemDto[];
    simulation: EngineSimulationResult;
    mapLens: MapLensId;
    selectedSectorId: string;
    plumeOn: boolean;
  },
): LeafletNs.PathOptions {
  const s = props.sgbItems.find((x) => x.id === sectorId);
  const c = props.simulation.sectors.find((x) => x.territory_id === sectorId);
  const sel = sectorId === props.selectedSectorId;
  let fill = "#0284c7";
  let border = "#0c4a6e";
  let opacity = 0.48;

  if (props.mapLens === "scenario" && c) {
    const f = c.hazard.scenario_inundation_frequency;
    if (f >= 0.75) {
      fill = "#ef4444";
      border = "#7f1d1d";
      opacity = 0.62;
    } else if (f >= 0.45) {
      fill = "#f97316";
      border = "#7c2d12";
      opacity = 0.54;
    } else if (f >= 0.2) {
      fill = "#f59e0b";
      border = "#78350f";
      opacity = 0.46;
    } else {
      fill = "#10b981";
      border = "#064e3b";
      opacity = 0.3;
    }
  } else if (props.mapLens === "vulnerability" && c) {
    const v = c.vulnerability.social_index;
    fill = v >= 0.8 ? "#9333ea" : v >= 0.7 ? "#c026d3" : "#f59e0b";
    border = "#3b0764";
    opacity = 0.6;
  } else if (props.mapLens === "recurrence" && s) {
    fill =
      s.recurrence_score >= 5
        ? "#ef4444"
        : s.recurrence_score === 4
          ? "#f97316"
          : s.recurrence_score === 3
            ? "#f59e0b"
            : "#0284c7";
    border = "#7f1d1d";
  } else if (props.mapLens === "risk" && s) {
    fill = s.risk_level === "Muito alto" ? "#ef4444" : "#f59e0b";
    border = "#7f1d1d";
  } else if (s) {
    fill =
      s.people_estimated >= 7000
        ? "#dc2626"
        : s.people_estimated >= 3500
          ? "#f97316"
          : "#eab308";
    border = "#7f1d1d";
  }

  const op =
    props.plumeOn && props.mapLens === "scenario"
      ? Math.max(0.18, opacity * 0.52)
      : opacity;
  return {
    color: sel ? "#ffffff" : border,
    weight: sel ? 3.5 : 1.8,
    fillColor: fill,
    fillOpacity: sel ? Math.min(0.75, op + 0.16) : op,
  };
}

export function PredictiveMapCanvas(props: PredictiveMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletNs.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNs | null>(null);
  const tileLayersRef = useRef<Record<"osm" | "satellite" | "topo", LeafletNs.TileLayer> | null>(null);
  const plumeLayerRef = useRef<PlumeLayerInstance | null>(null);
  const heatmapLayerRef = useRef<HeatmapLayerInstance | null>(null);
  const sectorsLayerRef = useRef<LeafletNs.GeoJSON | null>(null);
  const sectorLayerByIdRef = useRef<Record<string, LeafletNs.Layer>>({});
  const graphLayerRef = useRef<LeafletNs.LayerGroup | null>(null);
  const routesLayerRef = useRef<LeafletNs.LayerGroup | null>(null);
  const effectsLayerRef = useRef<LeafletNs.LayerGroup | null>(null);
  const sheltersLayerRef = useRef<LeafletNs.LayerGroup | null>(null);
  const publicAreasLayerRef = useRef<LeafletNs.LayerGroup | null>(null);

  const latestRef = useRef(props);
  latestRef.current = props;

  // Inicialização única do mapa Leaflet + camadas base e vetoriais estáticas
  useEffect(() => {
    let active = true;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = await import("leaflet");
      if (!active || !containerRef.current) return;

      const cur = latestRef.current;
      const map = L.map(containerRef.current, {
        center: [-31.742, -52.275],
        zoom: 12,
        zoomControl: true,
        preferCanvas: true,
      });

      const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19,
      });
      const satellite = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        { attribution: "&copy; Esri (gratuito)", maxZoom: 19 },
      );
      const topo = L.tileLayer(
        "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
        { attribution: "&copy; OpenTopoMap", maxZoom: 17 },
      );

      tileLayersRef.current = { osm, satellite, topo };
      if (cur.basemapMode === "satellite") satellite.addTo(map);
      else if (cur.basemapMode === "topo") topo.addTo(map);
      else osm.addTo(map);

      // Limite municipal oficial IBGE
      L.geoJSON(cur.boundaryGeojson as unknown as GeoJSON.GeoJsonObject, {
        style: {
          color: "#38bdf8",
          weight: 2,
          opacity: 0.75,
          dashArray: "7 5",
          fillOpacity: 0.02,
        },
        interactive: false,
      }).addTo(map);

      // Camadas Canvas
      const plumeLayer = createFloodPlumeLayer(L);
      const heatmapLayer = createHeatmapLayer(L);
      if (cur.visibility.plume) plumeLayer.addTo(map);
      if (cur.visibility.heatmap) heatmapLayer.addTo(map);

      // 11 Setores SGB 2025
      const sectorMap: Record<string, LeafletNs.Layer> = {};
      const sectorsLayer = L.geoJSON(
        cur.sgbGeojson as unknown as GeoJSON.GeoJsonObject,
        {
          style: (feat) => {
            const id = String(feat?.properties?.id ?? "");
            return computeSectorStyle(id, {
              sgbItems: latestRef.current.sgbItems,
              simulation: latestRef.current.simulation,
              mapLens: latestRef.current.mapLens,
              selectedSectorId: latestRef.current.selectedSectorId,
              plumeOn: latestRef.current.visibility.plume,
            });
          },
          onEachFeature: (feat, layer) => {
            const p = (feat?.properties ?? {}) as Record<string, unknown>;
            const id = String(p.id ?? "");
            const shortName = String(p.short_name ?? id);
            const riskLevel = String(p.risk_level ?? "");
            const people = Number(p.people_estimated ?? 0);
            sectorMap[id] = layer;
            layer.bindTooltip(
              `<b>${escapeHtml(shortName)}</b><br/>Risco: ${escapeHtml(riskLevel)} • ${fmtInt(people)} pess.`,
              { sticky: true },
            );
            layer.on("click", () => {
              latestRef.current.onSelectSector(id, true);
            });
          },
        },
      );
      if (cur.visibility.sectors) sectorsLayer.addTo(map);

      const graphLayer = L.layerGroup();
      if (cur.visibility.graph) graphLayer.addTo(map);

      const routesLayer = L.layerGroup();
      if (cur.visibility.routes) routesLayer.addTo(map);

      const effectsLayer = L.layerGroup();
      if (cur.visibility.effects) effectsLayer.addTo(map);

      const sheltersLayer = L.layerGroup();
      if (cur.visibility.shelters) sheltersLayer.addTo(map);

      const publicAreasLayer = L.layerGroup();
      if (cur.visibility.publicAreas) publicAreasLayer.addTo(map);

      leafletRef.current = L;
      mapRef.current = map;
      plumeLayerRef.current = plumeLayer;
      heatmapLayerRef.current = heatmapLayer;
      sectorsLayerRef.current = sectorsLayer;
      sectorLayerByIdRef.current = sectorMap;
      graphLayerRef.current = graphLayer;
      routesLayerRef.current = routesLayer;
      effectsLayerRef.current = effectsLayer;
      sheltersLayerRef.current = sheltersLayer;
      publicAreasLayerRef.current = publicAreasLayer;

      // Render inicial completo
      syncSimulationOverlays(L);
      syncRoutesOverlay(L);
      syncSheltersAndPublicAreas(L);
    }

    void init();

    return () => {
      active = false;
      mapRef.current?.remove();
      mapRef.current = null;
      leafletRef.current = null;
      tileLayersRef.current = null;
      plumeLayerRef.current = null;
      heatmapLayerRef.current = null;
      sectorsLayerRef.current = null;
      sectorLayerByIdRef.current = {};
      graphLayerRef.current = null;
      routesLayerRef.current = null;
      effectsLayerRef.current = null;
      sheltersLayerRef.current = null;
      publicAreasLayerRef.current = null;
    };
  }, []);

  function syncSimulationOverlays(L: typeof LeafletNs) {
    const cur = latestRef.current;
    const sim = cur.simulation;
    const cf = sim.models.connected_flood;
    const g = sim.mobility_graph;

    // Mancha DEM + TWI
    plumeLayerRef.current?.setData(cf.plume);

    // Calor de exposição por setor
    heatmapLayerRef.current?.setData(
      sim.sectors.map((c) => {
        const s = cur.sgbItems.find((x) => x.id === c.territory_id);
        return {
          lat: s ? s.centroid[0] : -31.76,
          lon: s ? s.centroid[1] : -52.33,
          exposed: c.exposure.population,
        };
      }),
    );

    // Estilo dos 11 setores SGB
    sectorsLayerRef.current?.eachLayer((layer) => {
      const featureLayer = layer as LeafletNs.Path & {
        feature?: { properties?: { id?: string } };
      };
      const id = String(featureLayer.feature?.properties?.id ?? "");
      if (id && typeof featureLayer.setStyle === "function") {
        featureLayer.setStyle(
          computeSectorStyle(id, {
            sgbItems: cur.sgbItems,
            simulation: sim,
            mapLens: cur.mapLens,
            selectedSectorId: cur.selectedSectorId,
            plumeOn: cur.visibility.plume,
          }),
        );
      }
    });

    // Grafo viário OSM 10x (213 nós / 292 arestas)
    const graphLayer = graphLayerRef.current;
    if (graphLayer) {
      graphLayer.clearLayers();
      for (const e of g.edges || []) {
        if (!e.coords || e.coords.length < 2) continue;
        const isBlocked = e.status === "blocked";
        const isDeg = e.status === "degraded";
        const color = isBlocked ? "#ef4444" : isDeg ? "#f59e0b" : "#10b981";
        const weight = isBlocked ? 3.5 : isDeg ? 2.6 : 1.6;
        const opacity = isBlocked ? 0.92 : isDeg ? 0.82 : 0.42;
        const elevTxt =
          e.min_elev_m != null ? ` • cota mín ${e.min_elev_m}m` : "";
        L.polyline(e.coords, {
          color,
          weight,
          opacity,
          dashArray: e.status === "open" ? undefined : "6 5",
        })
          .bindTooltip(
            `<b>${escapeHtml(e.name)}</b> • ${escapeHtml(e.status)} (${e.length_km} km${elevTxt})`,
          )
          .addTo(graphLayer);
      }
    }

    // Efeitos (setas de vento S/SE + pulsos isolamento + badges ✕ + callouts)
    const effectsLayer = effectsLayerRef.current;
    if (effectsLayer) {
      effectsLayer.clearLayers();
      if (cur.windKmh >= 20 && cur.hazardMode !== "rain") {
        const dur = Math.max(0.8, 2.4 - (cur.windKmh / 100) * 1.4).toFixed(2);
        const windPts: [number, number][] = [
          [-31.795, -52.165],
          [-31.76, -52.15],
          [-31.725, -52.135],
          [-31.785, -52.205],
          [-31.74, -52.185],
        ];
        for (const [wlat, wlon] of windPts) {
          L.marker([wlat, wlon], {
            interactive: false,
            icon: L.divIcon({
              className: "",
              html: `<div class="wind-arrow-marker" style="animation-duration:${dur}s">↖</div>`,
              iconSize: [22, 22],
              iconAnchor: [11, 11],
            }),
          }).addTo(effectsLayer);
        }
      }

      for (const sid of g.isolated_ids || []) {
        const s = cur.sgbItems.find((x) => x.id === sid);
        const pt: [number, number] | null = s
          ? s.centroid
          : sid === "ZONA_RURAL_COLONIA"
            ? [-31.605, -52.425]
            : null;
        if (!pt) continue;
        L.marker(pt, {
          interactive: false,
          icon: L.divIcon({
            className: "",
            html: `<div class="iso-pulse-wrap"><div class="iso-pulse-ring"></div><div class="iso-pulse-core"></div></div>`,
            iconSize: [26, 26],
            iconAnchor: [13, 13],
          }),
        }).addTo(effectsLayer);
      }

      const placedCutPts: [number, number][] = [];
      for (const edge of g.edges || []) {
        if (edge.status !== "blocked" || !edge.coords || !edge.coords.length) {
          continue;
        }
        const mid = edge.coords[Math.floor(edge.coords.length / 2)];
        const tooClose = placedCutPts.some(
          ([la, lo]) => Math.hypot(la - mid[0], lo - mid[1]) < 0.0085,
        );
        if (tooClose || placedCutPts.length >= 12) continue;
        placedCutPts.push(mid);
        L.marker(mid, {
          icon: L.divIcon({
            className: "",
            html: `<div class="cut-badge">✕</div>`,
            iconSize: [21, 21],
            iconAnchor: [10, 10],
          }),
        })
          .bindTooltip(`<b>Via Bloqueada:</b> ${escapeHtml(edge.name)}`)
          .addTo(effectsLayer);
      }

      const criticalCallouts = sim.sectors
        .filter((x) => x.exposure.population >= 800 || x.impact.is_isolated)
        .slice(0, 4);
      for (const c of criticalCallouts) {
        const s = cur.sgbItems.find((x) => x.id === c.territory_id);
        if (!s) continue;
        const lbl = s.short_name
          .split("—")[0]
          .split("(")[0]
          .trim()
          .slice(0, 17);
        L.marker([s.centroid[0] + 0.0045, s.centroid[1]], {
          interactive: false,
          icon: L.divIcon({
            className: "",
            html: `<div class="sector-callout ${c.impact.is_isolated ? "callout-crit" : ""}">${escapeHtml(lbl)} • ~${fmtInt(c.exposure.population)}</div>`,
            iconSize: [142, 20],
            iconAnchor: [71, 20],
          }),
        }).addTo(effectsLayer);
      }
    }
  }

  function syncRoutesOverlay(L: typeof LeafletNs) {
    const routesLayer = routesLayerRef.current;
    const plan = latestRef.current.aiPlan;
    if (!routesLayer) return;
    routesLayer.clearLayers();
    if (!plan) return;

    for (const vp of plan.vehicle_plans || []) {
      const color = vp.color || "#38bdf8";
      const isBoat = vp.vehicle_kind === "boat";
      if (vp.route_coords && vp.route_coords.length >= 2) {
        L.polyline(vp.route_coords, {
          color,
          weight: isBoat ? 4 : 4.5,
          opacity: 0.92,
          dashArray: isBoat ? "8 7" : undefined,
        })
          .bindTooltip(
            `<b>${escapeHtml(vp.vehicle_name)}</b> (${escapeHtml(vp.modal)})<br/>Carga: ${fmtInt(vp.total_weight_kg)} kg${vp.load_pct != null ? ` (${vp.load_pct}%)` : ""} • ~${vp.total_km} km • ~${vp.eta_minutes} min`,
          )
          .addTo(routesLayer);
      }

      for (const st of vp.stops || []) {
        if (typeof st.lat !== "number" || typeof st.lon !== "number") continue;
        const itemsHtml = st.items
          .map(
            (it) =>
              `• ${it.quantity} ${escapeHtml(it.unit)} de ${escapeHtml(it.item_label)}`,
          )
          .join("<br/>");
        L.marker([st.lat, st.lon], {
          icon: L.divIcon({
            className: "",
            html: `<div class="stop-pin" style="background:${color}">${st.stop_order}</div>`,
            iconSize: [22, 22],
            iconAnchor: [11, 11],
          }),
        })
          .bindPopup(
            `<b>${escapeHtml(vp.vehicle_name)} — Parada ${st.stop_order}</b><br/>${escapeHtml(st.destination_name)}<br/>${itemsHtml}`,
          )
          .addTo(routesLayer);
      }
    }
  }

  function syncSheltersAndPublicAreas(L: typeof LeafletNs) {
    const cur = latestRef.current;

    // Abrigos: prioriza projeção oficial do PostgreSQL se existir, senão usa os 8 abrigos de referência do motor
    const sheltersLayer = sheltersLayerRef.current;
    if (sheltersLayer) {
      sheltersLayer.clearLayers();
      if (cur.publicShelters.length > 0) {
        for (const sh of cur.publicShelters) {
          const coords = sh.geometry.coordinates;
          if (
            sh.geometry.type === "Point" &&
            Array.isArray(coords) &&
            coords.length >= 2 &&
            typeof coords[0] === "number" &&
            typeof coords[1] === "number"
          ) {
            L.circleMarker([coords[1], coords[0]], {
              radius: 8,
              color: "#ffffff",
              weight: 1.8,
              fillColor: "#10b981",
              fillOpacity: 0.94,
            })
              .bindPopup(
                `<b>${escapeHtml(sh.name)}</b><br/>${escapeHtml(sh.neighborhood ?? sh.municipality)}<br/><em>Fonte oficial: publico.abrigos</em>`,
              )
              .addTo(sheltersLayer);
          }
        }
      } else {
        for (const sh of cur.engineShelters) {
          L.circleMarker([sh.lat, sh.lon], {
            radius: Math.max(
              6,
              Math.min(11, 5 + Math.sqrt(Math.max(0, sh.current_occupancy)) * 0.5),
            ),
            color: "#ffffff",
            weight: 1.6,
            fillColor: "#10b981",
            fillOpacity: 0.92,
          })
            .bindPopup(
              `<b>${escapeHtml(sh.name)}</b><br/>${escapeHtml(sh.address)}<br/>Referência Mai/24: <b>${sh.current_occupancy}/${sh.capacity}</b>`,
            )
            .addTo(sheltersLayer);
        }
      }
    }

    // Áreas oficiais publicadas no PostgreSQL (publico.areas)
    const publicAreasLayer = publicAreasLayerRef.current;
    if (publicAreasLayer) {
      publicAreasLayer.clearLayers();
      for (const area of cur.publicAreas) {
        const feature: GeoJSON.Feature = {
          type: "Feature",
          properties: { name: area.name, category: area.category },
          geometry: area.geometry as unknown as GeoJSON.Geometry,
        };
        L.geoJSON(feature, {
          style: {
            color: "#facc15",
            fillColor: "#fef08a",
            fillOpacity: 0.22,
            weight: 2.5,
            dashArray: "5 4",
          },
        })
          .bindPopup(
            `<b>${escapeHtml(area.name)}</b><br/>${escapeHtml(area.category)}<br/><em>Projeção oficial: publico.areas</em>`,
          )
          .addTo(publicAreasLayer);
      }
    }
  }

  // Atualiza overlays quando simulação, lente, setor selecionado ou vento mudam
  useEffect(() => {
    const L = leafletRef.current;
    if (!L || !mapRef.current) return;
    syncSimulationOverlays(L);
  }, [
    props.simulation,
    props.mapLens,
    props.selectedSectorId,
    props.windKmh,
    props.hazardMode,
    props.visibility.plume,
  ]);

  // Atualiza rotas IA quando o plano muda
  useEffect(() => {
    const L = leafletRef.current;
    if (!L || !mapRef.current) return;
    syncRoutesOverlay(L);
  }, [props.aiPlan]);

  // Atualiza abrigos / áreas oficiais
  useEffect(() => {
    const L = leafletRef.current;
    if (!L || !mapRef.current) return;
    syncSheltersAndPublicAreas(L);
  }, [props.publicAreas, props.publicShelters, props.engineShelters]);

  // Alterna visibilidade das camadas
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const toggle = (layer: LeafletNs.Layer | null, show: boolean) => {
      if (!layer) return;
      if (show && !map.hasLayer(layer)) layer.addTo(map);
      else if (!show && map.hasLayer(layer)) map.removeLayer(layer);
    };
    toggle(plumeLayerRef.current, props.visibility.plume);
    toggle(heatmapLayerRef.current, props.visibility.heatmap);
    toggle(effectsLayerRef.current, props.visibility.effects);
    toggle(routesLayerRef.current, props.visibility.routes);
    toggle(graphLayerRef.current, props.visibility.graph);
    toggle(sectorsLayerRef.current, props.visibility.sectors);
    toggle(sheltersLayerRef.current, props.visibility.shelters);
    toggle(publicAreasLayerRef.current, props.visibility.publicAreas);
  }, [props.visibility]);

  // Alterna mapa-base (OSM Escuro / Satélite / OSM / Topo)
  useEffect(() => {
    const map = mapRef.current;
    const tiles = tileLayersRef.current;
    if (!map || !tiles) return;
    Object.values(tiles).forEach((tl) => {
      if (map.hasLayer(tl)) map.removeLayer(tl);
    });
    if (props.basemapMode === "satellite") tiles.satellite.addTo(map);
    else if (props.basemapMode === "topo") tiles.topo.addTo(map);
    else tiles.osm.addTo(map);
  }, [props.basemapMode]);

  // Atalhos de zoom (Urbano / Laranjal / Z3)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.zoomTrigger) return;
    const [center, zoom] = ZOOM_PRESETS[props.zoomTrigger.preset];
    map.flyTo(center, zoom, { duration: 0.65 });
  }, [props.zoomTrigger]);

  // Foco ao selecionar setor no ranking lateral
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !props.flyToSectorTrigger) return;
    const lyr = sectorLayerByIdRef.current[props.flyToSectorTrigger.id] as
      | (LeafletNs.Layer & { getBounds?: () => LeafletNs.LatLngBounds })
      | undefined;
    if (lyr?.getBounds) {
      map.flyToBounds(lyr.getBounds().pad(0.6), { maxZoom: 15, duration: 0.6 });
    }
  }, [props.flyToSectorTrigger]);

  // Recalcula tamanho ao entrar/sair do Modo Apresentação
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(timer);
  }, [props.cinemaMode]);

  return (
    <div
      aria-label="Mapa interativo preditivo de Pelotas (MDT/TWI, SGB 2025 e grafo OSM)"
      className={`nexo-predictive-map ${props.basemapMode === "osm-dark" ? "osm-dark-mode" : ""}`}
      ref={containerRef}
    />
  );
}

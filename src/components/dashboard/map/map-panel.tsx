"use client";

import { useMemo, useState } from "react";

import type {
  PublicMapAlert,
  PublicMapArea,
  PublicMapData,
  PublicMapGeometry,
  PublicMapShelter,
} from "@/lib/public-map";

import { DashboardCard, DashboardSectionHeading } from "../ui";

type MapLayerId = "areas" | "shelters" | "alerts";
type Position = [number, number];

const layerOptions: { id: MapLayerId; label: string }[] = [
  { id: "areas", label: "Áreas publicadas" },
  { id: "shelters", label: "Abrigos abertos" },
  { id: "alerts", label: "Alertas ativos" },
];

function flattenPositions(value: unknown): Position[] {
  if (!Array.isArray(value)) return [];
  if (
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  ) {
    return [[value[0], value[1]]];
  }
  return value.flatMap(flattenPositions);
}

function geometryPositions(geometry: PublicMapGeometry): Position[] {
  return flattenPositions(geometry.coordinates);
}

function geometryPath(
  geometry: PublicMapGeometry,
  project: (position: Position) => Position,
): string[] {
  if (geometry.type === "Point") return [];
  if (geometry.type === "LineString") {
    const positions = flattenPositions(geometry.coordinates).map(project);
    return positions.length < 2
      ? []
      : [positions.map(([x, y], index) => `${index ? "L" : "M"}${x},${y}`).join(" ")];
  }
  if (!Array.isArray(geometry.coordinates)) return [];

  const paths: string[] = [];
  for (const polygon of geometry.coordinates) {
    if (!Array.isArray(polygon)) continue;
    for (const ring of polygon) {
      const positions = flattenPositions(ring).map(project);
      if (positions.length < 3) continue;
      paths.push(
        `${positions.map(([x, y], index) => `${index ? "L" : "M"}${x},${y}`).join(" ")} Z`,
      );
    }
  }
  return paths;
}

function categoryLabel(category: string): string {
  const labels: Record<string, string> = {
    risco_enchente: "Risco de enchente",
    risco_geologico: "Risco geológico",
    vento_previsto: "Vento previsto",
    area_atingida: "Área atingida",
    outra: "Outra área",
  };
  return labels[category] ?? category;
}

function severityLabel(severity: string): string {
  const labels: Record<string, string> = {
    informativo: "Informativo",
    atencao: "Atenção",
    alerta: "Alerta",
    emergencia: "Emergência",
  };
  return labels[severity] ?? severity;
}

function selectedFeatures(
  layer: MapLayerId,
  data: PublicMapData,
): { areas: PublicMapArea[]; shelters: PublicMapShelter[]; alerts: PublicMapAlert[] } {
  if (layer === "areas") {
    return { areas: data.areas, shelters: [], alerts: [] };
  }
  if (layer === "shelters") {
    return { areas: [], shelters: data.shelters, alerts: [] };
  }
  const areaIds = new Set(data.alerts.flatMap((alert) => alert.areaIds));
  return {
    areas: data.areas.filter((area) => areaIds.has(area.id)),
    shelters: [],
    alerts: data.alerts,
  };
}

function PublicGeographicMap({
  areas,
  shelters,
}: {
  areas: PublicMapArea[];
  shelters: PublicMapShelter[];
}) {
  const positions = [
    ...areas.flatMap((area) => geometryPositions(area.geometry)),
    ...shelters.flatMap((shelter) => geometryPositions(shelter.geometry)),
  ];
  if (positions.length === 0) {
    return <p>Nenhuma geometria pública válida nesta camada.</p>;
  }

  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const longitudeRange = Math.max(maxLongitude - minLongitude, 0.0001);
  const latitudeRange = Math.max(maxLatitude - minLatitude, 0.0001);
  const project = ([longitude, latitude]: Position): Position => [
    30 + ((longitude - minLongitude) / longitudeRange) * 740,
    30 + ((maxLatitude - latitude) / latitudeRange) * 460,
  ];

  return (
    <div className="illustrative-map-frame public-geographic-map-frame">
      <svg
        aria-label="Geometrias de áreas públicas e abrigos ativos"
        className="illustrative-map public-geographic-map"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        viewBox="0 0 800 520"
      >
        <rect fill="#EEF1F4" height="520" width="800" />
        {areas.map((area) =>
          area.geometry.type === "Point" ? (
            <circle
              cx={project(geometryPositions(area.geometry)[0])[0]}
              cy={project(geometryPositions(area.geometry)[0])[1]}
              fill="#B34700"
              key={area.id}
              r="7"
              stroke="#fff"
              strokeWidth="2"
            />
          ) : (
            geometryPath(area.geometry, project).map((path, index) => (
              <path
                d={path}
                fill={area.geometry.type === "MultiPolygon" ? "#F3C7A6" : "none"}
                fillOpacity="0.55"
                key={`${area.id}:${index}`}
                stroke="#B34700"
                strokeWidth="3"
              />
            ))
          ),
        )}
        {shelters.map((shelter) => {
          const point = geometryPositions(shelter.geometry)[0];
          if (!point) return null;
          const [x, y] = project(point);
          return (
            <g key={shelter.id}>
              <circle cx={x} cy={y} fill="#0B4F9C" r="9" stroke="#fff" strokeWidth="2" />
              <title>{shelter.name}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function MapPanel({ data }: { data: PublicMapData }) {
  const [activeLayer, setActiveLayer] = useState<MapLayerId>("areas");
  const visible = useMemo(
    () => selectedFeatures(activeLayer, data),
    [activeLayer, data],
  );

  return (
    <DashboardCard
      className="map-panel"
      id="mapa-da-cidade"
      labelledBy="city-map-title"
    >
      <DashboardSectionHeading id="city-map-title" title="Mapa público" />
      <div aria-label="Camadas do mapa" className="map-layer-selector" role="group">
        {layerOptions.map((layer) => (
          <button
            aria-pressed={activeLayer === layer.id}
            className={activeLayer === layer.id ? "map-layer-active" : ""}
            key={layer.id}
            onClick={() => setActiveLayer(layer.id)}
            type="button"
          >
            {layer.label}
          </button>
        ))}
      </div>
      <PublicGeographicMap areas={visible.areas} shelters={visible.shelters} />
      <p className="map-card-note">
        Geometrias oficiais das projeções públicas, sem mapa-base. A camada não
        inclui endereços residenciais, ocupação de abrigos ou pontos não publicados.
      </p>
      <section aria-label="Itens da camada selecionada" className="map-feature-list">
        {activeLayer === "areas" && (
          <ul>
            {visible.areas.map((area) => (
              <li key={area.id}>
                <strong>{area.name}</strong>
                <span>{categoryLabel(area.category)}</span>
              </li>
            ))}
          </ul>
        )}
        {activeLayer === "shelters" && (
          <ul>
            {visible.shelters.map((shelter) => (
              <li key={shelter.id}>
                <strong>{shelter.name}</strong>
                <span>{shelter.neighborhood ?? shelter.municipality}</span>
              </li>
            ))}
          </ul>
        )}
        {activeLayer === "alerts" && (
          <ul>
            {visible.alerts.map((alert) => (
              <li key={alert.id}>
                <strong>{alert.title} · {severityLabel(alert.severity)}</strong>
                <span>{alert.message}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DashboardCard>
  );
}

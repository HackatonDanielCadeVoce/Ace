"use client";

import { useMemo, useState } from "react";

import type {
  AILogisticsPlanDto,
  MobileSimulationOutput,
} from "@/lib/engine-client";
import type {
  PublicMapAlert,
  PublicMapArea,
  PublicMapData,
  PublicMapShelter,
} from "@/lib/public-map";

import { DashboardButton, DashboardCard, DashboardSectionHeading, StatusBadge } from "../ui";
import {
  InteractivePelotasMap,
  type MapLayerId,
} from "./interactive-pelotas-map";

const layerOptions: { id: MapLayerId; label: string }[] = [
  { id: "areas", label: "Áreas publicadas" },
  { id: "shelters", label: "Abrigos abertos" },
  { id: "alerts", label: "Alertas ativos" },
  { id: "simulation", label: "Simulação (Motor IA)" },
];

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
  if (layer === "simulation") {
    return { areas: data.areas, shelters: data.shelters, alerts: data.alerts };
  }
  const areaIds = new Set(data.alerts.flatMap((alert) => alert.areaIds));
  return {
    areas: data.areas.filter((area) => areaIds.has(area.id)),
    shelters: [],
    alerts: data.alerts,
  };
}

export function MapPanel({ data }: { data: PublicMapData }) {
  const [activeLayer, setActiveLayer] = useState<MapLayerId>("areas");
  const [water, setWater] = useState(1.2);
  const [rain, setRain] = useState(85);
  const [wind, setWind] = useState(45);
  const [horizon, setHorizon] = useState(24);
  const [simulation, setSimulation] = useState<MobileSimulationOutput | null>(null);
  const [simLoading, setSimLoading] = useState(false);
  const [simError, setSimError] = useState("");
  const [aiPlan, setAiPlan] = useState<AILogisticsPlanDto | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const visible = useMemo(
    () => selectedFeatures(activeLayer, data),
    [activeLayer, data],
  );

  async function runSimulation() {
    setSimLoading(true);
    setSimError("");
    try {
      const res = await fetch("/api/simulacao-inundacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ water, rain, wind, horizon }),
      });
      const payload = (await res.json()) as MobileSimulationOutput & { error?: string };
      if (!res.ok) {
        setSimError(payload.error ?? "Não foi possível simular este cenário.");
        return;
      }
      setSimulation(payload);
    } catch {
      setSimError("Falha de rede ao consultar o motor de simulação.");
    } finally {
      setSimLoading(false);
    }
  }

  async function runAiLogistics() {
    setAiLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/interno/logistica-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hazard_mode: "compound",
          water_level_rel_m: water,
          rain_24h_mm: rain,
          wind_sse_kmh: wind,
          horizon_hours: horizon,
        }),
      });
      const payload = (await res.json()) as {
        available?: boolean;
        plan?: AILogisticsPlanDto;
        error?: string;
      };
      if (!res.ok || !payload.plan) {
        setAiError(payload.error ?? "Motor logístico IA indisponível.");
        return;
      }
      setAiPlan(payload.plan);
    } catch {
      setAiError("Falha de rede ao consultar a sugestão logística.");
    } finally {
      setAiLoading(false);
    }
  }

  const affectedRoadsCount = simulation
    ? simulation.vias.filter((road) => road.situacao !== "open").length
    : 0;

  return (
    <DashboardCard
      className="map-panel"
      id="mapa-da-cidade"
      labelledBy="city-map-title"
    >
      <DashboardSectionHeading id="city-map-title" title="Mapa e simulação" />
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
      <InteractivePelotasMap
        activeLayer={activeLayer}
        areas={visible.areas}
        shelters={visible.shelters}
        simulation={simulation}
      />
      <p className="map-card-note">
        Mapa-base OpenStreetMap com projeções públicas oficiais (áreas e abrigos). Dados pessoais e endereços residenciais nunca são expostos nesta camada.
      </p>

      {activeLayer === "simulation" && (
        <section aria-label="Simulação experimental e logística IA" className="map-sim-panel">
          <div className="map-sim-header">
            <strong>Cenário experimental (Motor Minuano + DEM/TWI)</strong>
            <StatusBadge variant="info">Uso analítico</StatusBadge>
          </div>
          <div className="map-sim-grid">
            <label className="form-field" htmlFor="sim-water">
              <span>Nível da lagoa (m)</span>
              <input
                className="form-control"
                id="sim-water"
                max={3.5}
                min={0}
                onChange={(e) => setWater(Number(e.currentTarget.value) || 0)}
                step={0.1}
                type="number"
                value={water}
              />
            </label>
            <label className="form-field" htmlFor="sim-rain">
              <span>Chuva 24 h (mm)</span>
              <input
                className="form-control"
                id="sim-rain"
                max={350}
                min={0}
                onChange={(e) => setRain(Number(e.currentTarget.value) || 0)}
                step={5}
                type="number"
                value={rain}
              />
            </label>
            <label className="form-field" htmlFor="sim-wind">
              <span>Vento S/SE (km/h)</span>
              <input
                className="form-control"
                id="sim-wind"
                max={140}
                min={0}
                onChange={(e) => setWind(Number(e.currentTarget.value) || 0)}
                step={5}
                type="number"
                value={wind}
              />
            </label>
            <label className="form-field" htmlFor="sim-horizon">
              <span>Horizonte (h)</span>
              <input
                className="form-control"
                id="sim-horizon"
                max={72}
                min={0}
                onChange={(e) => setHorizon(Math.round(Number(e.currentTarget.value) || 0))}
                step={6}
                type="number"
                value={horizon}
              />
            </label>
          </div>
          <div className="map-sim-actions">
            <DashboardButton disabled={simLoading} onClick={runSimulation}>
              {simLoading ? "Simulando..." : "Simular cenário"}
            </DashboardButton>
            {!data.simulated && (
              <DashboardButton
                disabled={aiLoading}
                onClick={runAiLogistics}
                variant="secondary"
              >
                {aiLoading ? "Calculando plano..." : "Gerar sugestão logística (IA)"}
              </DashboardButton>
            )}
          </div>
          {simError && <p className="stock-error">{simError}</p>}
          {aiError && <p className="stock-error">{aiError}</p>}

          {simulation && (
            <div className="map-sim-summary">
              <p>
                <strong>Pessoas expostas estimadas (p10–p90):</strong>{" "}
                {simulation.resumo.expostos_p10.toLocaleString("pt-BR")} –{" "}
                {simulation.resumo.expostos_p90.toLocaleString("pt-BR")} (mediana{" "}
                {simulation.resumo.expostos_p50.toLocaleString("pt-BR")})
              </p>
              <p>
                <strong>Mancha estimada:</strong>{" "}
                {simulation.resumo.area_km2.toFixed(2)} km² · profundidade máx.{" "}
                {simulation.resumo.profundidade_max_m.toFixed(2)} m ·{" "}
                {affectedRoadsCount} vias em alerta/bloqueio
              </p>
              <p>
                <strong>Áreas com risco de isolamento:</strong>{" "}
                {simulation.isoladas.length > 0
                  ? simulation.isoladas.join(", ")
                  : "Nenhuma comunidade isolada neste cenário"}
              </p>
            </div>
          )}

          {aiPlan && (
            <div className="map-ai-plan">
              <p>
                <strong>Sugestão logística experimental:</strong>{" "}
                {aiPlan.fleet_used} de {aiPlan.fleet_total} frotas ·{" "}
                {aiPlan.total_stops} paradas ·{" "}
                {aiPlan.total_weight_kg.toLocaleString("pt-BR")} kg ({aiPlan.solver_status})
              </p>
              <ul>
                {aiPlan.vehicle_plans.map((vp) => (
                  <li key={vp.vehicle_id}>
                    <strong>
                      {vp.vehicle_name} ({vp.modal})
                    </strong>{" "}
                    — {vp.stops.length} parada(s), ~{vp.eta_minutes} min:{" "}
                    {vp.stops.map((s) => `${s.stop_order}. ${s.destination_name}`).join(" → ")}
                  </li>
                ))}
              </ul>
              <p className="prediction-model-note">{aiPlan.caveat}</p>
            </div>
          )}
        </section>
      )}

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

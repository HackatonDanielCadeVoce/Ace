"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import type {
  AILogisticsPlanDto,
  EngineBootstrapContextDto,
  EngineSimulationResult,
  HazardMode,
  LiveForecastDto,
} from "@/lib/engine-client";
import type { PublicMapData } from "@/lib/public-map";

import { AiImpactPanel } from "./ai-impact-panel";
import { ForecastTable } from "./forecast-table";
import { MapPanel } from "./map-panel";
import { PredictionCharts } from "./prediction-charts";
import {
  type BasemapMode,
  type MapLayerVisibility,
  type MapLensId,
  PredictiveMapCanvas,
  type ZoomPresetKey,
} from "./predictive-map-canvas";
import { RegionalPredictions } from "./regional-predictions";
import { SectorSidebar } from "./sector-sidebar";

const HORIZONS = [0, 6, 12, 24, 36, 48, 72] as const;

type PresetKey = "normal" | "urban_storm" | "lagoon_may24" | "compound_extreme";

const PITCH_PRESETS: Record<
  PresetKey,
  {
    label: string;
    hazard: HazardMode;
    level: number;
    rain: number;
    wind: number;
    horizonIdx: number;
  }
> = {
  normal: {
    label: "Normal",
    hazard: "compound",
    level: 0.2,
    rain: 15,
    wind: 10,
    horizonIdx: 2,
  },
  urban_storm: {
    label: "Chuva Urbana",
    hazard: "rain",
    level: 0.4,
    rain: 135,
    wind: 20,
    horizonIdx: 2,
  },
  lagoon_may24: {
    label: "Cheia Lagunar (Mai/24)",
    hazard: "lagoon",
    level: 1.8,
    rain: 35,
    wind: 75,
    horizonIdx: 5,
  },
  compound_extreme: {
    label: "Composto Crítico",
    hazard: "compound",
    level: 1.9,
    rain: 130,
    wind: 70,
    horizonIdx: 4,
  },
};

function fmtInt(n: number | null | undefined): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Math.round(Number(n)).toLocaleString("pt-BR");
}

function fmtDec(n: number | null | undefined, d = 1): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("pt-BR", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });
}

interface PredictiveWorkspaceProps {
  publicData: PublicMapData;
  initialContext: EngineBootstrapContextDto | null;
  initialForecast: LiveForecastDto | null;
}

export function PredictiveWorkspace({
  publicData,
  initialContext,
  initialForecast,
}: PredictiveWorkspaceProps) {
  if (!initialContext) {
    return (
      <>
        <p className="map-demo-notice">
          Motor preditivo FastAPI (Minuano) indisponível no momento. Exibindo o
          mapa público conectado ao PostgreSQL.
        </p>
        <div className="map-dashboard-grid">
          <MapPanel data={publicData} />
          <div className="map-side-column">
            <ForecastTable liveForecast={initialForecast} />
            <RegionalPredictions data={publicData} />
          </div>
        </div>
      </>
    );
  }

  return (
    <PredictiveWorkspaceInner
      context={initialContext}
      initialForecast={initialForecast}
      publicData={publicData}
    />
  );
}

function PredictiveWorkspaceInner({
  publicData,
  context,
  initialForecast,
}: {
  publicData: PublicMapData;
  context: EngineBootstrapContextDto;
  initialForecast: LiveForecastDto | null;
}) {
  const [simulation, setSimulation] = useState<EngineSimulationResult>(
    context.simulation,
  );
  const [aiPlan, setAiPlan] = useState<AILogisticsPlanDto | null>(
    context.ai_logistics,
  );
  const [liveForecast, setLiveForecast] = useState<LiveForecastDto | null>(
    initialForecast,
  );

  // Parâmetros de simulação (alinhados ao bootstrap padrão: compound, 1.2m, 85mm, 45km/h, T+24h)
  const [hazardMode, setHazardMode] = useState<HazardMode>("compound");
  const [waterLevel, setWaterLevel] = useState(1.2);
  const [rain24h, setRain24h] = useState(85);
  const [windSse, setWindSse] = useState(45);
  const [horizonIdx, setHorizonIdx] = useState(3);
  const [activePreset, setActivePreset] = useState<PresetKey | "live" | null>(
    null,
  );
  const [liveMeteo, setLiveMeteo] = useState<Record<string, number> | null>(
    null,
  );
  const [liveLabel, setLiveLabel] = useState<string | null>(null);
  const [showFineTune, setShowFineTune] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Estado visual do mapa
  const [mapLens, setMapLens] = useState<MapLensId>("scenario");
  const [basemapMode, setBasemapMode] = useState<BasemapMode>("osm-dark");
  const [cinemaMode, setCinemaMode] = useState(false);
  const [visibility, setVisibility] = useState<MapLayerVisibility>({
    plume: true,
    heatmap: true,
    effects: true,
    routes: false,
    graph: true,
    sectors: true,
    shelters: true,
    publicAreas: publicData.areas.length > 0,
  });

  // Setor selecionado + aba lateral
  const defaultSector =
    context.sgb_sectors.items.find((s) => s.id === "RS_PELOTAS_SR_010_SGB")
      ?.id ??
    context.sgb_sectors.items[0]?.id ??
    "";
  const [selectedSectorId, setSelectedSectorId] = useState(defaultSector);
  const [sideTab, setSideTab] = useState<"ranking" | "dossier">("ranking");
  const [zoomTrigger, setZoomTrigger] = useState<{
    preset: ZoomPresetKey;
    seq: number;
  } | null>(null);
  const [flyToSectorTrigger, setFlyToSectorTrigger] = useState<{
    id: string;
    seq: number;
  } | null>(null);

  // Estados de carregamento e feedback
  const [simLoading, setSimLoading] = useState(false);
  const [forecastLoading, setForecastLoading] = useState(false);
  const [routesLoading, setRoutesLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const debounceRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const paramsRef = useRef({
    hazardMode,
    waterLevel,
    rain24h,
    windSse,
    horizonIdx,
    liveMeteo,
  });
  paramsRef.current = {
    hazardMode,
    waterLevel,
    rain24h,
    windSse,
    horizonIdx,
    liveMeteo,
  };

  const runSimulation = useCallback(
    async (params: {
      hazard: HazardMode;
      level: number;
      rain: number;
      wind: number;
      hIdx: number;
      meteo: Record<string, number> | null;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSimLoading(true);
      setErrorMessage(null);
      try {
        const res = await fetch("/api/interno/predicao/simular", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            hazard_mode: params.hazard,
            water_level_rel_m: params.level,
            rain_24h_mm: params.rain,
            wind_sse_kmh: params.wind,
            horizon_hours: HORIZONS[params.hIdx] ?? 24,
            n_scenarios: 60,
            live_meteo: params.meteo,
          }),
        });
        const payload = (await res.json()) as {
          simulation?: EngineSimulationResult;
          error?: string;
        };
        if (!res.ok || !payload.simulation) {
          setErrorMessage(
            payload.error ?? "Não foi possível executar a simulação preditiva.",
          );
          return;
        }
        setSimulation(payload.simulation);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setErrorMessage("Falha de rede ao consultar o motor preditivo.");
      } finally {
        if (abortRef.current === controller) {
          setSimLoading(false);
        }
      }
    },
    [],
  );

  const scheduleSimulation = useCallback(
    (
      next: {
        hazard: HazardMode;
        level: number;
        rain: number;
        wind: number;
        hIdx: number;
        meteo: Record<string, number> | null;
      },
      immediate = false,
    ) => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      if (immediate) {
        void runSimulation(next);
      } else {
        debounceRef.current = window.setTimeout(() => {
          void runSimulation(next);
        }, 120);
      }
    },
    [runSimulation],
  );

  // Animação temporal T+0h → T+72h
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      const cur = paramsRef.current;
      const nextIdx = (cur.horizonIdx + 1) % HORIZONS.length;
      setHorizonIdx(nextIdx);
      void runSimulation({
        hazard: cur.hazardMode,
        level: cur.waterLevel,
        rain: cur.rain24h,
        wind: cur.windSse,
        hIdx: nextIdx,
        meteo: cur.liveMeteo,
      });
    }, 1350);
    return () => window.clearInterval(timer);
  }, [playing, runSimulation]);

  // Tecla Esc fecha o Modo Apresentação
  useEffect(() => {
    if (!cinemaMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCinemaMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cinemaMode]);

  // Limpa timers/abort ao desmontar
  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  function applyPreset(key: PresetKey) {
    const p = PITCH_PRESETS[key];
    setPlaying(false);
    setActivePreset(key);
    setLiveMeteo(null);
    setLiveLabel(null);
    setHazardMode(p.hazard);
    setWaterLevel(p.level);
    setRain24h(p.rain);
    setWindSse(p.wind);
    setHorizonIdx(p.horizonIdx);
    setStatusMessage(`Cenário aplicado: ${p.label}`);
    scheduleSimulation(
      {
        hazard: p.hazard,
        level: p.level,
        rain: p.rain,
        wind: p.wind,
        hIdx: p.horizonIdx,
        meteo: null,
      },
      true,
    );
  }

  async function applyLiveForecast72h() {
    setPlaying(false);
    setForecastLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/interno/previsao?refresh=true");
      const payload = (await res.json()) as {
        forecast?: LiveForecastDto;
        error?: string;
      };
      if (!res.ok || !payload.forecast) {
        setErrorMessage(
          payload.error ?? "Não foi possível obter a previsão real de 72h.",
        );
        return;
      }
      const fc = payload.forecast;
      setLiveForecast(fc);
      const rec = fc.recommended_simulation;
      const meteo = fc.live_meteo_features ?? null;
      const hIdx = 3; // T+24h
      setActivePreset("live");
      setLiveMeteo(meteo);
      setLiveLabel(fc.source_label);
      setHazardMode(rec.hazard_mode);
      setWaterLevel(rec.water_level_rel_m);
      setRain24h(rec.rain_24h_mm);
      setWindSse(rec.wind_sse_kmh);
      setHorizonIdx(hIdx);
      const s = fc.summary_72h;
      setStatusMessage(
        `${fc.live_online ? "Previsão Real 72h (Open-Meteo)" : "Fallback ERA5"}: pico ${s.pelotas_rain_24h_peak_mm} mm · vento S/SE ${s.pelotas_wind_sse_peak_kmh} km/h · nível est. +${s.estimated_water_level_rel_m} m`,
      );
      scheduleSimulation(
        {
          hazard: rec.hazard_mode,
          level: rec.water_level_rel_m,
          rain: rec.rain_24h_mm,
          wind: rec.wind_sse_kmh,
          hIdx,
          meteo,
        },
        true,
      );
    } catch {
      setErrorMessage("Falha de rede ao consultar a previsão real de 72h.");
    } finally {
      setForecastLoading(false);
    }
  }

  async function computeAiRoutes() {
    setRoutesLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/interno/logistica-ia", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hazard_mode: hazardMode,
          water_level_rel_m: waterLevel,
          rain_24h_mm: rain24h,
          wind_sse_kmh: windSse,
          horizon_hours: HORIZONS[horizonIdx] ?? 24,
        }),
      });
      const payload = (await res.json()) as {
        plan?: AILogisticsPlanDto;
        error?: string;
      };
      if (!res.ok || !payload.plan) {
        setErrorMessage(payload.error ?? "Motor logístico IA indisponível.");
        return;
      }
      setAiPlan(payload.plan);
      setVisibility((prev) => ({ ...prev, routes: true }));
      setStatusMessage(
        `Rotas IA (${payload.plan.solver_status}): ${payload.plan.fleet_used} veículo(s) · ${payload.plan.total_stops} parada(s) · ${fmtInt(payload.plan.total_weight_kg)} kg`,
      );
    } catch {
      setErrorMessage("Falha de rede ao calcular rotas logísticas IA.");
    } finally {
      setRoutesLoading(false);
    }
  }

  function handleSelectSector(sectorId: string, openDossier: boolean) {
    setSelectedSectorId(sectorId);
    if (openDossier) setSideTab("dossier");
    setFlyToSectorTrigger((prev) => ({
      id: sectorId,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }

  function toggleLayer(key: keyof MapLayerVisibility) {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const u = simulation.uncertainty;
  const cf = simulation.models.connected_flood;
  const g = simulation.mobility_graph;
  const currentHorizon = HORIZONS[horizonIdx] ?? u.horizon_hours;

  return (
    <div className="nexo-predictive-workspace">
      {/* Faixa de 4 KPIs Contextuais (commit 31d2b37) */}
      <section
        aria-label="Indicadores preditivos principais"
        className="nexo-kpi-strip"
      >
        <article className="dashboard-card nexo-kpi-card">
          <div className="nexo-kpi-head">
            <span>População em Risco (SGB 2025)</span>
            <span className="nexo-badge nexo-badge-real">Dado real</span>
          </div>
          <strong className="nexo-kpi-val">46.748</strong>
          <span className="nexo-kpi-foot">
            11 setores • 11.687 domicílios (fator 4×)
          </span>
        </article>

        <article className="dashboard-card nexo-kpi-card nexo-kpi-accent">
          <div className="nexo-kpi-head">
            <span>Exposição Monte Carlo (T+{u.horizon_hours}h)</span>
            <span className="nexo-badge nexo-badge-sim">Simulado</span>
          </div>
          <strong className="nexo-kpi-val">
            {fmtInt(u.total_exposed_p50)} pess.
          </strong>
          <span className="nexo-kpi-foot">
            Banda p10–p90: {fmtInt(u.total_exposed_p10)} a{" "}
            {fmtInt(u.total_exposed_p90)} (ERA5)
          </span>
        </article>

        <article className="dashboard-card nexo-kpi-card">
          <div className="nexo-kpi-head">
            <span>Mancha Conectada (DEM Real)</span>
            <span className="nexo-badge nexo-badge-reanalysis">Terrarium</span>
          </div>
          <strong className="nexo-kpi-val">
            {fmtDec(cf.flooded_area_km2, 1)} km²
          </strong>
          <span className="nexo-kpi-foot">
            Lâmina máx.: {fmtDec(cf.max_simulated_depth_m, 2)} m •{" "}
            {cf.flooded_cells_count || 0} células
          </span>
        </article>

        <article className="dashboard-card nexo-kpi-card">
          <div className="nexo-kpi-head">
            <span>Isolamento Viário (NetworkX)</span>
            <span className="nexo-badge nexo-badge-sim">Grafos</span>
          </div>
          <strong className="nexo-kpi-val">
            {g.isolated_communities.length} área(s)
          </strong>
          <span className="nexo-kpi-foot">
            {g.node_count} nós · {g.edge_count} vias • {g.blocked_edges.length}{" "}
            bloq.
          </span>
        </article>
      </section>

      {/* Grade Principal: Mapa + Simulador à esquerda | Isolamento + Setores à direita */}
      <div className="nexo-map-layout">
        <div className="nexo-map-column">
          {/* Painel Hero do Mapa */}
          <section
            aria-label="Mapa preditivo de Pelotas"
            className={`dashboard-card nexo-map-panel ${cinemaMode ? "cinema-mode" : ""}`}
          >
            <div className="nexo-map-toolbar">
              <div className="nexo-toolbar-group">
                <select
                  aria-label="Camada temática dos setores SGB"
                  className="nexo-select-sm"
                  onChange={(e) => setMapLens(e.currentTarget.value as MapLensId)}
                  value={mapLens}
                >
                  <option value="scenario">
                    Camada: Simulação Monte Carlo (F_i)
                  </option>
                  <option value="vulnerability">
                    Camada: Vulnerabilidade Social (V_i)
                  </option>
                  <option value="recurrence">
                    Camada: Recorrência Histórica (SGB)
                  </option>
                  <option value="risk">Camada: Grau de Risco SGB 2025</option>
                  <option value="population">
                    Camada: População Estimada (SGB)
                  </option>
                </select>

                <div className="nexo-layer-toggles">
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.plume}
                      onChange={() => toggleLayer("plume")}
                      type="checkbox"
                    />
                    Mancha DEM
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.heatmap}
                      onChange={() => toggleLayer("heatmap")}
                      type="checkbox"
                    />
                    Calor
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.effects}
                      onChange={() => toggleLayer("effects")}
                      type="checkbox"
                    />
                    Vento &amp; Pulsos
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.routes}
                      onChange={() => toggleLayer("routes")}
                      type="checkbox"
                    />
                    Rotas IA
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.graph}
                      onChange={() => toggleLayer("graph")}
                      type="checkbox"
                    />
                    Grafo
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.sectors}
                      onChange={() => toggleLayer("sectors")}
                      type="checkbox"
                    />
                    Setores
                  </label>
                  <label className="nexo-toggle-chip">
                    <input
                      checked={visibility.shelters}
                      onChange={() => toggleLayer("shelters")}
                      type="checkbox"
                    />
                    Abrigos
                  </label>
                  {publicData.areas.length > 0 && (
                    <label className="nexo-toggle-chip">
                      <input
                        checked={visibility.publicAreas}
                        onChange={() => toggleLayer("publicAreas")}
                        type="checkbox"
                      />
                      Áreas Oficiais
                    </label>
                  )}
                </div>
              </div>

              <div className="nexo-toolbar-group">
                <div className="nexo-zoom-presets">
                  <button
                    className="nexo-btn-xs"
                    onClick={() =>
                      setZoomTrigger((p) => ({
                        preset: "urban",
                        seq: (p?.seq ?? 0) + 1,
                      }))
                    }
                    type="button"
                  >
                    Urbano
                  </button>
                  <button
                    className="nexo-btn-xs"
                    onClick={() =>
                      setZoomTrigger((p) => ({
                        preset: "laranjal",
                        seq: (p?.seq ?? 0) + 1,
                      }))
                    }
                    type="button"
                  >
                    Laranjal
                  </button>
                  <button
                    className="nexo-btn-xs"
                    onClick={() =>
                      setZoomTrigger((p) => ({
                        preset: "z3",
                        seq: (p?.seq ?? 0) + 1,
                      }))
                    }
                    type="button"
                  >
                    Z3
                  </button>

                  <select
                    aria-label="Selecionar mapa de fundo gratuito"
                    className="nexo-select-sm"
                    onChange={(e) =>
                      setBasemapMode(e.currentTarget.value as BasemapMode)
                    }
                    value={basemapMode}
                  >
                    <option value="osm-dark">OSM Escuro</option>
                    <option value="satellite">Satélite (Esri)</option>
                    <option value="osm">OpenStreetMap</option>
                    <option value="topo">Relevo (Topo)</option>
                  </select>

                  <button
                    className="nexo-btn-cinema"
                    onClick={() => setCinemaMode((v) => !v)}
                    type="button"
                  >
                    {cinemaMode ? "✕ Sair" : "Apresentação"}
                  </button>
                </div>
              </div>
            </div>

            <div className="nexo-map-stage">
              <PredictiveMapCanvas
                aiPlan={aiPlan}
                basemapMode={basemapMode}
                boundaryGeojson={context.boundary_geojson}
                cinemaMode={cinemaMode}
                engineShelters={context.shelters}
                flyToSectorTrigger={flyToSectorTrigger}
                hazardMode={hazardMode}
                mapLens={mapLens}
                onSelectSector={handleSelectSector}
                publicAreas={publicData.areas}
                publicShelters={publicData.shelters}
                selectedSectorId={selectedSectorId}
                sgbGeojson={context.sgb_sectors.geojson}
                sgbItems={context.sgb_sectors.items}
                simulation={simulation}
                visibility={visibility}
                windKmh={windSse}
                zoomTrigger={zoomTrigger}
              />

              {/* HUD Ao Vivo sobre o Mapa */}
              <div className="nexo-map-hud">
                <div className="nexo-hud-pill">
                  <span>Horizonte</span>
                  <strong>T+{u.horizon_hours}h</strong>
                </div>
                <div className="nexo-hud-pill">
                  <span>Exposição p50</span>
                  <strong>~{fmtInt(u.total_exposed_p50)}</strong>
                </div>
                <div className="nexo-hud-pill">
                  <span>Mancha DEM</span>
                  <strong>{fmtDec(cf.flooded_area_km2, 1)} km²</strong>
                </div>
                <div className="nexo-hud-pill">
                  <span>Lâmina Máx.</span>
                  <strong>{fmtDec(cf.max_simulated_depth_m, 2)} m</strong>
                </div>
                <div className="nexo-hud-pill">
                  <span>Isoladas</span>
                  <strong>{g.isolated_communities.length}</strong>
                </div>
              </div>

              {/* Timeline flutuante do Modo Apresentação */}
              {cinemaMode && (
                <div className="nexo-cinema-timeline">
                  <div className="nexo-cinema-top">
                    <div className="nexo-preset-bar">
                      {(Object.keys(PITCH_PRESETS) as PresetKey[]).map((key) => (
                        <button
                          className={`nexo-preset-btn ${activePreset === key ? "active" : ""}`}
                          key={key}
                          onClick={() => applyPreset(key)}
                          type="button"
                        >
                          {PITCH_PRESETS[key].label}
                        </button>
                      ))}
                      <button
                        className={`nexo-preset-btn nexo-preset-live ${activePreset === "live" ? "active" : ""}`}
                        disabled={forecastLoading}
                        onClick={applyLiveForecast72h}
                        type="button"
                      >
                        {forecastLoading ? "Buscando 72h..." : "Previsão Real 72h"}
                      </button>
                    </div>
                    <div className="nexo-play-controls">
                      <button
                        className="nexo-btn-primary"
                        onClick={() => setPlaying((p) => !p)}
                        type="button"
                      >
                        {playing ? "⏸ Pausar" : "▶ Animar 72h"}
                      </button>
                      <button
                        className="nexo-btn-ghost"
                        onClick={() => setCinemaMode(false)}
                        type="button"
                      >
                        ✕ Sair
                      </button>
                    </div>
                  </div>
                  <div className="nexo-horizon-bar">
                    <input
                      aria-label="Horizonte temporal em apresentação"
                      max={HORIZONS.length - 1}
                      min={0}
                      onChange={(e) => {
                        const idx = Number(e.currentTarget.value);
                        setHorizonIdx(idx);
                        scheduleSimulation({
                          hazard: hazardMode,
                          level: waterLevel,
                          rain: rain24h,
                          wind: windSse,
                          hIdx: idx,
                          meteo: liveMeteo,
                        });
                      }}
                      step={1}
                      type="range"
                      value={horizonIdx}
                    />
                    <div className="nexo-horizon-ticks">
                      {HORIZONS.map((h) => (
                        <span key={h}>T+{h}h</span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Legenda flutuante */}
              <div className="nexo-map-legend">
                <div className="nexo-legend-title">
                  Mancha DEM (binary_propagation + TWI)
                </div>
                <div className="nexo-legend-row">
                  <span
                    className="nexo-swatch"
                    style={{ background: "#67e8f9" }}
                  />{" "}
                  0,1–0,4m ·{" "}
                  <span
                    className="nexo-swatch"
                    style={{ background: "#0ea5e9" }}
                  />{" "}
                  0,4–1,1m ·{" "}
                  <span
                    className="nexo-swatch"
                    style={{ background: "#1d4ed8" }}
                  />{" "}
                  &gt;1,1m
                </div>
                <div className="nexo-legend-row">
                  <span
                    className="nexo-swatch"
                    style={{ background: "#c084fc" }}
                  />{" "}
                  Pluvial TWI ·{" "}
                  <span
                    className="nexo-line-swatch"
                    style={{ background: "#10b981" }}
                  />{" "}
                  Livre ·{" "}
                  <span
                    className="nexo-line-swatch"
                    style={{ background: "#ef4444" }}
                  />{" "}
                  Bloq.
                </div>
              </div>

              <div className="nexo-map-floating-note">
                <strong>Base real + simulação experimental:</strong> Polígonos
                SGB 2025 + elevação real AWS Terrarium + Monte Carlo embasado em
                36 anos ERA5. Não substitui verificação de campo.
              </div>
            </div>
          </section>

          {/* Painel de Controles do Simulador */}
          <section
            aria-label="Controles de simulação preditiva"
            className="dashboard-card nexo-scenario-panel"
          >
            <div className="nexo-scenario-header">
              <div className="nexo-preset-bar">
                <span className="nexo-preset-title">Cenários rápidos:</span>
                {(Object.keys(PITCH_PRESETS) as PresetKey[]).map((key) => (
                  <button
                    className={`nexo-preset-btn ${activePreset === key ? "active" : ""}`}
                    key={key}
                    onClick={() => applyPreset(key)}
                    type="button"
                  >
                    {PITCH_PRESETS[key].label}
                  </button>
                ))}
                <button
                  className={`nexo-preset-btn nexo-preset-live ${activePreset === "live" ? "active" : ""}`}
                  disabled={forecastLoading}
                  onClick={applyLiveForecast72h}
                  type="button"
                >
                  {forecastLoading ? "Buscando 72h..." : "Previsão Real 72h"}
                </button>
              </div>

              <div className="nexo-play-controls">
                <button
                  className="nexo-btn-primary"
                  onClick={() => setPlaying((p) => !p)}
                  type="button"
                >
                  {playing ? "⏸ Pausar" : "▶ Animar 72h"}
                </button>
                <button
                  className="nexo-btn-xs"
                  onClick={() => setShowFineTune((v) => !v)}
                  type="button"
                >
                  {showFineTune ? "Ocultar ajuste fino" : "Ajuste fino"}
                </button>
                {!publicData.simulated && (
                  <button
                    className="nexo-btn-xs"
                    disabled={routesLoading}
                    onClick={computeAiRoutes}
                    type="button"
                  >
                    {routesLoading ? "Calculando..." : "Rotas IA (MILP)"}
                  </button>
                )}
              </div>
            </div>

            <div className="nexo-horizon-bar">
              <div className="nexo-slider-label">
                <label htmlFor="nexo-sim-horizon">
                  Evolução no tempo (Horizonte){" "}
                  {simLoading ? "· recalculando..." : ""}
                </label>
                <span className="nexo-horizon-pill">T + {currentHorizon}h</span>
              </div>
              <input
                id="nexo-sim-horizon"
                max={HORIZONS.length - 1}
                min={0}
                onChange={(e) => {
                  const idx = Number(e.currentTarget.value);
                  setHorizonIdx(idx);
                  scheduleSimulation({
                    hazard: hazardMode,
                    level: waterLevel,
                    rain: rain24h,
                    wind: windSse,
                    hIdx: idx,
                    meteo: liveMeteo,
                  });
                }}
                step={1}
                type="range"
                value={horizonIdx}
              />
              <div className="nexo-horizon-ticks">
                {HORIZONS.map((h) => (
                  <span key={h}>T+{h}h</span>
                ))}
              </div>
            </div>

            {showFineTune && (
              <div className="nexo-finetune-grid">
                <div className="nexo-control-block">
                  <label htmlFor="nexo-sim-hazard">Tipo de ameaça</label>
                  <select
                    id="nexo-sim-hazard"
                    onChange={(e) => {
                      const nextHazard = e.currentTarget.value as HazardMode;
                      setHazardMode(nextHazard);
                      setActivePreset(null);
                      scheduleSimulation({
                        hazard: nextHazard,
                        level: waterLevel,
                        rain: rain24h,
                        wind: windSse,
                        hIdx: horizonIdx,
                        meteo: liveMeteo,
                      });
                    }}
                    value={hazardMode}
                  >
                    <option value="compound">Evento Composto</option>
                    <option value="lagoon">Inundação Lagunar</option>
                    <option value="rain">Chuva Urbana (TWI)</option>
                  </select>
                </div>

                <div className="nexo-control-block">
                  <div className="nexo-slider-label">
                    <label htmlFor="nexo-sim-level">Elevação relativa</label>
                    <strong>+{fmtDec(waterLevel, 2)} m</strong>
                  </div>
                  <input
                    id="nexo-sim-level"
                    max={2.5}
                    min={0}
                    onChange={(e) => {
                      const val = Number(e.currentTarget.value);
                      setWaterLevel(val);
                      setActivePreset(null);
                      scheduleSimulation({
                        hazard: hazardMode,
                        level: val,
                        rain: rain24h,
                        wind: windSse,
                        hIdx: horizonIdx,
                        meteo: liveMeteo,
                      });
                    }}
                    step={0.1}
                    type="range"
                    value={waterLevel}
                  />
                </div>

                <div className="nexo-control-block">
                  <div className="nexo-slider-label">
                    <label htmlFor="nexo-sim-rain">Chuva 24h</label>
                    <strong>{rain24h} mm</strong>
                  </div>
                  <input
                    id="nexo-sim-rain"
                    max={180}
                    min={0}
                    onChange={(e) => {
                      const val = Number(e.currentTarget.value);
                      setRain24h(val);
                      setActivePreset(null);
                      scheduleSimulation({
                        hazard: hazardMode,
                        level: waterLevel,
                        rain: val,
                        wind: windSse,
                        hIdx: horizonIdx,
                        meteo: liveMeteo,
                      });
                    }}
                    step={5}
                    type="range"
                    value={rain24h}
                  />
                </div>

                <div className="nexo-control-block">
                  <div className="nexo-slider-label">
                    <label htmlFor="nexo-sim-wind">Vento S/SE</label>
                    <strong>{windSse} km/h</strong>
                  </div>
                  <input
                    id="nexo-sim-wind"
                    max={100}
                    min={0}
                    onChange={(e) => {
                      const val = Number(e.currentTarget.value);
                      setWindSse(val);
                      setActivePreset(null);
                      scheduleSimulation({
                        hazard: hazardMode,
                        level: waterLevel,
                        rain: rain24h,
                        wind: val,
                        hIdx: horizonIdx,
                        meteo: liveMeteo,
                      });
                    }}
                    step={5}
                    type="range"
                    value={windSse}
                  />
                </div>
              </div>
            )}

            {statusMessage && (
              <p className="nexo-status-msg">{statusMessage}</p>
            )}
            {errorMessage && <p className="stock-error">{errorMessage}</p>}

            {simulation.alert_suggestion && (
              <div className="nexo-alert-suggestion">
                <div>
                  <strong>{simulation.alert_suggestion.title}</strong>
                  <p>{simulation.alert_suggestion.message_ops}</p>
                </div>
                <Link className="nexo-btn-primary" href="/alertas/novo">
                  Revisar em Alertas →
                </Link>
              </div>
            )}
          </section>
        </div>

        {/* Coluna Lateral: Isolamento Viário + Setores Críticos / Dossiê + Views Oficiais */}
        <SectorSidebar
          activeTab={sideTab}
          onSelectSector={(id) => handleSelectSector(id, false)}
          onTabChange={setSideTab}
          publicData={publicData}
          selectedSectorId={selectedSectorId}
          sgbItems={context.sgb_sectors.items}
          simulation={simulation}
        />
      </div>

      {/* Painel de Predição IA Campeã (Hurdle + ExtraTrees + CQR + XAI) */}
      <AiImpactPanel
        ai={simulation.ai_impact_prediction}
        liveLabel={liveLabel}
      />

      {/* 2 Gráficos Essenciais: Evolução Monte Carlo T+0h→T+72h + Clima (Ao Vivo / 36a / Mai/24) */}
      <PredictionCharts
        currentHorizonHours={currentHorizon}
        hidrosensSeries={context.hidrosens.series_3h}
        liveForecast={liveForecast}
        may2024Daily={context.climate.may2024_daily}
        seasonality={context.climate.seasonality}
        trajectory={u.trajectory}
      />
    </div>
  );
}

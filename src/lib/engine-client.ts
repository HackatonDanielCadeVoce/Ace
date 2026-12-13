import "server-only";

export interface MobileSimulationInput {
  water: number;
  rain: number;
  wind: number;
  horizon: number;
}

export interface MobileSimulationArea {
  id: string;
  frequencia: number;
  expostos: number;
  profundidade_m: number;
  isolada: boolean;
}

export interface MobileSimulationRoad {
  id: string;
  nome: string;
  situacao: string;
  coords: [number, number][];
}

export interface MobileSimulationOutput {
  parametros: {
    hazard_mode: string;
    water_level_rel_m: number;
    rain_24h_mm: number;
    wind_sse_kmh: number;
    balance_90d_mm: number;
    horizon_hours: number;
    n_scenarios: number;
  };
  resumo: {
    expostos_p10: number;
    expostos_p50: number;
    expostos_p90: number;
    area_km2: number;
    profundidade_max_m: number;
  };
  mancha: {
    dlat: number;
    dlon: number;
    cells: [number, number, number, string | number][];
  };
  areas: MobileSimulationArea[];
  vias: MobileSimulationRoad[];
  isoladas: string[];
}

export interface AILogisticsPlanInput {
  hazard_mode?: "compound" | "lagoon" | "rain";
  water_level_rel_m: number;
  rain_24h_mm: number;
  wind_sse_kmh: number;
  horizon_hours: number;
}

export interface AILogisticsVehicleStopDto {
  stop_order: number;
  destination_name: string;
  access_status?: string;
  lat?: number;
  lon?: number;
  total_weight_kg: number;
  items: { item_label: string; quantity: number; unit: string }[];
}

export interface AILogisticsVehiclePlanDto {
  vehicle_id: string;
  vehicle_name: string;
  vehicle_kind: string;
  modal: string;
  color?: string;
  total_weight_kg: number;
  capacity_kg: number;
  load_pct?: number;
  total_km: number;
  eta_minutes: number;
  route_coords?: [number, number][];
  stops: AILogisticsVehicleStopDto[];
}

export interface AILogisticsPlanDto {
  solver: string;
  solver_status: string;
  fleet_used: number;
  fleet_total: number;
  total_stops: number;
  total_weight_kg: number;
  vehicle_plans: AILogisticsVehiclePlanDto[];
  caveat: string;
}

export interface LiveForecastDayDto {
  date: string;
  rain_mm: number;
  wind_max_kmh: number;
  wind_sse_kmh: number;
}

export interface LiveForecastDto {
  source: string;
  source_label: string;
  live_online: boolean;
  fetched_at: string;
  fallback_reason?: string;
  forecast_days?: LiveForecastDayDto[];
  recommended_simulation: {
    hazard_mode: "compound" | "lagoon" | "rain";
    water_level_rel_m: number;
    rain_24h_mm: number;
    wind_sse_kmh: number;
    horizon_hours: number;
  };
  summary_72h: {
    pelotas_rain_24h_peak_mm: number;
    pelotas_rain_72h_total_mm: number;
    pelotas_wind_sse_peak_kmh: number;
    pelotas_api_085: number;
    pelotas_rain_30d_mm: number;
    poa_upstream_rain_10d_mm: number;
    balance_30d_mm: number;
    estimated_water_level_rel_m: number;
  };
  live_meteo_features?: Record<string, number> | null;
}

export interface EngineHealthDto {
  status: string;
  timestamp: string;
  municipality_id: string;
  engine_version: string;
  sgb_sectors: number;
  atlas_events: number;
  shelters: number;
  shelters_source?: string;
  postgres_connected?: boolean;
  postgres_counts?: {
    abrigos: number;
    alertas: number;
    areas: number;
  } | null;
  paid_apis_used: boolean;
}

/* =========================================================================
 * CONTRATO COMPLETO DO MOTOR PREDITIVO NEXO (COMMIT 31d2b37)
 * ========================================================================= */

export type HazardMode = "compound" | "lagoon" | "rain";

export interface EngineSimulationRequest {
  hazard_mode: HazardMode;
  water_level_rel_m: number;
  rain_24h_mm: number;
  wind_sse_kmh: number;
  balance_90d_mm?: number;
  horizon_hours: number;
  n_scenarios?: number;
  live_meteo?: Record<string, number> | null;
}

export interface EnginePlumeDto {
  dlat: number;
  dlon: number;
  cells: [number, number, number, number][];
}

export interface EngineSectorContractDto {
  territory_id: string;
  short_name?: string;
  hazard: {
    scenario_inundation_frequency: number;
    calibrated_probability: number | null;
    estimated_depth_m: number | null;
  };
  exposure: {
    population: number;
    buildings: number;
    critical_facilities: number;
  };
  vulnerability: {
    social_index: number;
  };
  impact: {
    priority: "critical" | "high" | "medium" | "low";
    priority_score: number;
    is_isolated: boolean;
  };
  monte_carlo?: {
    scenario_inundation_frequency: number;
    exposed_p10: number;
    exposed_p50: number;
    exposed_p90: number;
  };
}

export interface EngineRoadEdgeDto {
  id: string;
  name: string;
  u: string;
  v: string;
  status: "open" | "degraded" | "blocked";
  length_km: number;
  highway?: string;
  min_elev_m?: number | null;
  coords: [number, number][];
}

export interface EngineMobilityGraphDto {
  graph_source?: string;
  node_count: number;
  edge_count: number;
  isolated_communities: Array<{ id?: string; name: string }>;
  isolated_ids: string[];
  blocked_edges: EngineRoadEdgeDto[];
  degraded_edges?: EngineRoadEdgeDto[];
  edges: EngineRoadEdgeDto[];
  disclaimer?: string;
}

export interface EngineTrajectoryPointDto {
  horizon_hours: number;
  label: string;
  exposed_p10: number;
  exposed_p50: number;
  exposed_p90: number;
  alert_sectors: number;
}

export interface EngineAiImpactPredictionDto {
  available: boolean;
  validation_status: string;
  calibrated_probability: number | null;
  trained_on?: string;
  preprocessing?: string;
  desabrigados: {
    model: string;
    occurrence_score: number;
    point_estimate: number;
    cqr_p10: number;
    cqr_p50: number;
    cqr_p90: number;
    benchmark_pelotas_rmsle: number;
    benchmark_cqr_coverage: number;
  };
  desalojados: {
    model: string;
    point_estimate: number;
    cqr_p10: number;
    cqr_p50: number;
    cqr_p90: number;
    benchmark_pelotas_mae_gain_pct: number;
    benchmark_cqr_coverage: number;
  };
  physical_lagoon_index: {
    formula: string;
    z_score: number;
    band: "baixo" | "moderado" | "alto" | "critico";
    validated_may2024_laranjal_spearman: number;
    validated_may2024_saogoncalo_spearman: number;
  };
  xai_drivers: Array<{
    driver: string;
    share_pct: number;
  }>;
}

export interface EngineAlertSuggestionDto {
  phase: string;
  severity: string;
  hazard_type: string;
  target_sectors: string[];
  title: string;
  message_pop: string;
  message_ops: string;
  requires_human_approval: boolean;
}

export interface EngineSimulationResult {
  issued_at: string;
  municipality_id: string;
  inputs: Record<string, unknown>;
  quality: {
    validation_status: string;
    flags: string[];
  };
  models: {
    connected_flood: {
      model_id: string;
      version: string;
      dem_source: string;
      pluvial_method?: string;
      twi_enabled?: boolean;
      horizon_hours: number;
      effective_level_rel_m: number;
      flooded_cells_count: number;
      flooded_area_km2: number;
      mean_simulated_depth_m: number;
      max_simulated_depth_m: number;
      plume: EnginePlumeDto;
    };
  };
  ai_impact_prediction?: EngineAiImpactPredictionDto | null;
  uncertainty: {
    n_scenarios: number;
    horizon_hours: number;
    horizon_spread_pct?: number;
    empirical_basis?: {
      available: boolean;
      source_days?: number;
      wet_days_n?: number;
    };
    total_exposed_p10: number;
    total_exposed_p50: number;
    total_exposed_p90: number;
    total_expected_exposure?: number;
    trajectory: EngineTrajectoryPointDto[];
  };
  sectors: EngineSectorContractDto[];
  mobility_graph: EngineMobilityGraphDto;
  alert_suggestion?: EngineAlertSuggestionDto | null;
  status: string;
}

export interface SgbSectorItemDto {
  id: string;
  short_name: string;
  local: string;
  risk_level: string;
  dwellings: number;
  buildings: number;
  people_estimated: number;
  area_km2: number;
  centroid: [number, number];
  description: string;
  system: string;
  recurrence_label: string;
  recurrence_score: number;
}

export interface EngineClimateSeasonalityDto {
  label: string;
  mean_rain_mm: number;
  events_water: number;
  events_dry: number;
}

export interface EngineMay2024DailyDto {
  date: string;
  rain_mm: number;
  wind_ms?: number;
}

export interface EngineHidroSensPointDto {
  ts: string;
  field1?: number | null;
  field2?: number | null;
}

export interface EngineShelterRefDto {
  id: string | number;
  name: string;
  address: string;
  lat: number;
  lon: number;
  capacity: number;
  current_occupancy: number;
}

export interface EngineBootstrapContextDto {
  boundary_geojson: Record<string, unknown>;
  sgb_sectors: {
    geojson: Record<string, unknown>;
    items: SgbSectorItemDto[];
  };
  climate: {
    seasonality: EngineClimateSeasonalityDto[];
    may2024_daily: EngineMay2024DailyDto[];
  };
  hidrosens: {
    series_3h: Record<string, EngineHidroSensPointDto[]>;
  };
  shelters: EngineShelterRefDto[];
  simulation: EngineSimulationResult;
  ai_logistics: AILogisticsPlanDto | null;
}

export function getEngineBaseUrl(): string | null {
  const raw = process.env.NEXO_ENGINE_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, "");
}

async function fetchEngineJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<T | null> {
  const baseUrl = getEngineBaseUrl();
  if (!baseUrl) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function simularInundacaoViaEngine(
  input: MobileSimulationInput,
): Promise<Record<string, unknown> | null> {
  return fetchEngineJson<Record<string, unknown>>(
    "/api/engine/simulate-mobile",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    45_000,
  );
}

export async function obterContextoPreditivoEngine(): Promise<EngineBootstrapContextDto | null> {
  const raw = await fetchEngineJson<{
    static?: {
      boundary_geojson?: Record<string, unknown>;
      sgb_sectors?: {
        geojson: Record<string, unknown>;
        items: SgbSectorItemDto[];
      };
      climate?: {
        seasonality: EngineClimateSeasonalityDto[];
        may2024_daily: EngineMay2024DailyDto[];
      };
      hidrosens?: {
        series_3h: Record<string, EngineHidroSensPointDto[]>;
      };
    };
    operational?: {
      shelters?: EngineShelterRefDto[];
    };
    simulation?: EngineSimulationResult;
    ai_logistics?: AILogisticsPlanDto | null;
  }>("/api/bootstrap", { method: "GET" }, 25_000);

  if (
    !raw?.static?.boundary_geojson ||
    !raw.static.sgb_sectors ||
    !raw.simulation
  ) {
    return null;
  }

  return {
    boundary_geojson: raw.static.boundary_geojson,
    sgb_sectors: raw.static.sgb_sectors,
    climate: {
      seasonality: raw.static.climate?.seasonality ?? [],
      may2024_daily: raw.static.climate?.may2024_daily ?? [],
    },
    hidrosens: {
      series_3h: raw.static.hidrosens?.series_3h ?? {},
    },
    shelters: raw.operational?.shelters ?? [],
    simulation: raw.simulation,
    ai_logistics: raw.ai_logistics ?? null,
  };
}

export async function executarSimulacaoCompletaEngine(
  input: EngineSimulationRequest,
): Promise<EngineSimulationResult | null> {
  return fetchEngineJson<EngineSimulationResult>(
    "/api/engine/simulate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hazard_mode: input.hazard_mode,
        water_level_rel_m: input.water_level_rel_m,
        rain_24h_mm: input.rain_24h_mm,
        wind_sse_kmh: input.wind_sse_kmh,
        balance_90d_mm: input.balance_90d_mm ?? -40,
        horizon_hours: input.horizon_hours,
        n_scenarios: input.n_scenarios ?? 60,
        live_meteo: input.live_meteo ?? null,
      }),
    },
    45_000,
  );
}

export async function obterPrevisao72hEngine(
  refresh = false,
): Promise<LiveForecastDto | null> {
  const query = refresh ? "?refresh=true" : "";
  return fetchEngineJson<LiveForecastDto>(
    `/api/forecast/live${query}`,
    { method: "GET" },
    8_000,
  );
}

export async function obterSaudeEngine(): Promise<EngineHealthDto | null> {
  return fetchEngineJson<EngineHealthDto>(
    "/api/health",
    { method: "GET" },
    4_000,
  );
}

export async function obterPlanoLogisticaIAEngine(
  input: AILogisticsPlanInput,
): Promise<AILogisticsPlanDto | null> {
  return fetchEngineJson<AILogisticsPlanDto>(
    "/api/logistics/ai-plan",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        hazard_mode: input.hazard_mode ?? "compound",
        water_level_rel_m: input.water_level_rel_m,
        rain_24h_mm: input.rain_24h_mm,
        wind_sse_kmh: input.wind_sse_kmh,
        horizon_hours: input.horizon_hours,
      }),
    },
    30_000,
  );
}

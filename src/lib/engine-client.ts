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
    cells: [number, number, number, string][];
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
  total_weight_kg: number;
  items: { item_label: string; quantity: number; unit: string }[];
}

export interface AILogisticsVehiclePlanDto {
  vehicle_id: string;
  vehicle_name: string;
  vehicle_kind: string;
  modal: string;
  total_weight_kg: number;
  capacity_kg: number;
  total_km: number;
  eta_minutes: number;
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
    hazard_mode: string;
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

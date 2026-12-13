import {
  executarSimulacaoCompletaEngine,
  type HazardMode,
} from "@/lib/engine-client";
import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

function unauthorized(status: number) {
  return Response.json(
    { error: "Autenticação necessária." },
    { status, headers: privateNoStoreHeaders() },
  );
}

function parseLiveMeteo(raw: unknown): Record<string, number> | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) return null;
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (
      key.length <= 48 &&
      /^[a-z0-9_]+$/i.test(key) &&
      typeof val === "number" &&
      Number.isFinite(val)
    ) {
      result[key] = val;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

export async function POST(request: Request) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  if (!context.operator.permissionCodes.includes("ocorrencia.ler")) {
    return Response.json(
      { error: "A permissão ocorrencia.ler é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json(
      { error: "Envie os dados no formato JSON." },
      { status: 415, headers: privateNoStoreHeaders() },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return Response.json(
        { error: "Parâmetros de simulação inválidos." },
        { status: 400, headers: privateNoStoreHeaders() },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "Corpo JSON inválido." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }

  const hazardMode: HazardMode =
    body.hazard_mode === "lagoon" || body.hazard_mode === "rain"
      ? body.hazard_mode
      : "compound";

  const limits = {
    water_level_rel_m: [0, 3.5],
    rain_24h_mm: [0, 350],
    wind_sse_kmh: [0, 140],
    horizon_hours: [0, 72],
  } as const;

  for (const [key, [min, max]] of Object.entries(limits)) {
    const val = body[key];
    if (
      typeof val !== "number" ||
      !Number.isFinite(val) ||
      val < min ||
      val > max ||
      (key === "horizon_hours" && !Number.isInteger(val))
    ) {
      return Response.json(
        { error: `Parâmetro ${key} fora dos limites permitidos.` },
        { status: 400, headers: privateNoStoreHeaders() },
      );
    }
  }

  const nScenariosRaw = body.n_scenarios;
  const nScenarios =
    typeof nScenariosRaw === "number" &&
    Number.isInteger(nScenariosRaw) &&
    nScenariosRaw >= 10 &&
    nScenariosRaw <= 120
      ? nScenariosRaw
      : 60;

  const result = await executarSimulacaoCompletaEngine({
    hazard_mode: hazardMode,
    water_level_rel_m: Number(body.water_level_rel_m),
    rain_24h_mm: Number(body.rain_24h_mm),
    wind_sse_kmh: Number(body.wind_sse_kmh),
    horizon_hours: Number(body.horizon_hours),
    n_scenarios: nScenarios,
    live_meteo: parseLiveMeteo(body.live_meteo),
  });

  if (!result) {
    return Response.json(
      { available: false, error: "Motor preditivo FastAPI indisponível." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  return Response.json(
    { available: true, experimental: true, simulation: result },
    { status: 200, headers: privateNoStoreHeaders() },
  );
}

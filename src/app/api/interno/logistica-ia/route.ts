import { obterPlanoLogisticaIAEngine } from "@/lib/engine-client";
import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

function unauthorized(status: number) {
  return Response.json(
    { error: "Autenticação necessária." },
    { status, headers: privateNoStoreHeaders() },
  );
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
  if (context.operator.simulation) {
    return Response.json(
      { error: "O plano logístico operacional está indisponível na sessão de simulação." },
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
        { error: "Parâmetros inválidos." },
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

  const plan = await obterPlanoLogisticaIAEngine({
    hazard_mode:
      body.hazard_mode === "lagoon" || body.hazard_mode === "rain"
        ? body.hazard_mode
        : "compound",
    water_level_rel_m: Number(body.water_level_rel_m),
    rain_24h_mm: Number(body.rain_24h_mm),
    wind_sse_kmh: Number(body.wind_sse_kmh),
    horizon_hours: Number(body.horizon_hours),
  });

  if (!plan) {
    return Response.json(
      { available: false, error: "Motor logístico IA indisponível." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  return Response.json(
    { available: true, experimental: true, plan },
    { status: 200, headers: privateNoStoreHeaders() },
  );
}

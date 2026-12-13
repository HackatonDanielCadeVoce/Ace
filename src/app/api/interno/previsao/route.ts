import { obterPrevisao72hEngine } from "@/lib/engine-client";
import { privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

function unauthorized(status: number) {
  return Response.json(
    { error: "Autenticação necessária." },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function GET(request: Request) {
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
      { error: "Previsão operacional indisponível na sessão de simulação." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }

  const refresh = new URL(request.url).searchParams.get("refresh") === "true";
  const forecast = await obterPrevisao72hEngine(refresh);
  if (!forecast) {
    return Response.json(
      { available: false, error: "Motor preditivo FastAPI indisponível." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  return Response.json(
    {
      available: true,
      experimental: true,
      forecast,
    },
    { status: 200, headers: privateNoStoreHeaders() },
  );
}

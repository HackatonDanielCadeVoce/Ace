import { obterContextoPreditivoEngine } from "@/lib/engine-client";
import { privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";

export const dynamic = "force-dynamic";

function unauthorized(status: number) {
  return Response.json(
    { error: "Autenticação necessária." },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function GET() {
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

  const bootstrap = await obterContextoPreditivoEngine();
  if (!bootstrap) {
    return Response.json(
      { available: false, error: "Motor preditivo FastAPI indisponível." },
      { status: 503, headers: privateNoStoreHeaders() },
    );
  }

  return Response.json(
    { available: true, experimental: true, context: bootstrap },
    { status: 200, headers: privateNoStoreHeaders() },
  );
}

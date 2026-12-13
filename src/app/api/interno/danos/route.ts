import { getOperatorContext } from "@/lib/operator-auth";
import {
  DamageOperationsError,
  getDamageOperationsData,
  verifyDamage,
} from "@/lib/damage-operations";
import {
  isSameOriginRequest,
  privateNoStoreHeaders,
} from "@/lib/internal-api";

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
  try {
    const data = await getDamageOperationsData(
      context.operator,
      new URL(request.url).searchParams.get("eventId"),
    );
    return Response.json(data, { headers: privateNoStoreHeaders() });
  } catch (error) {
    if (error instanceof DamageOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao carregar danos:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar os dados de danos." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

export async function POST(request: Request) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  if (!context.operator.permissionCodes.includes("ocorrencia.escrever")) {
    return Response.json(
      { error: "A permissão ocorrencia.escrever é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "O registro de danos está desabilitado na sessão de simulação." },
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

  try {
    const body: unknown = await request.json();
    const result = await verifyDamage(context.operator, body);
    return Response.json(result, {
      status: 201,
      headers: privateNoStoreHeaders(),
    });
  } catch (error) {
    if (error instanceof DamageOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao verificar dano:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível registrar a verificação do dano." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

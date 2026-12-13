import { getOperatorContext } from "@/lib/operator-auth";
import {
  executeResourceOperation,
  getDeliveryOperationsData,
  ResourceOperationsError,
} from "@/lib/resource-operations";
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

export async function GET() {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  try {
    const data = await getDeliveryOperationsData(context.operator);
    return Response.json(data, { headers: privateNoStoreHeaders() });
  } catch (error) {
    if (error instanceof ResourceOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao carregar as entregas:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar as entregas." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

export async function POST(request: Request) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  if (!context.operator.permissionCodes.includes("entrega.gerenciar")) {
    return Response.json(
      { error: "A permissão entrega.gerenciar é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "As operações de entrega estão desabilitadas na sessão de simulação." },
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
    const result = await executeResourceOperation(
      context.operator,
      await request.json(),
      "delivery",
    );
    return Response.json(result, {
      status: 201,
      headers: privateNoStoreHeaders(),
    });
  } catch (error) {
    if (error instanceof ResourceOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha na operação de entrega:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível concluir a operação de entrega." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

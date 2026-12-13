import { getOperatorContext } from "@/lib/operator-auth";
import {
  executeResourceOperation,
  getStockOperationsData,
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
    const data = await getStockOperationsData(context.operator);
    return Response.json(data, { headers: privateNoStoreHeaders() });
  } catch (error) {
    if (error instanceof ResourceOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao carregar o estoque:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar o estoque." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

export async function POST(request: Request) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  if (!context.operator.permissionCodes.includes("estoque.gerenciar")) {
    return Response.json(
      { error: "A permissão estoque.gerenciar é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "As operações de estoque estão desabilitadas na sessão de simulação." },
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
      "stock",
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
      "Falha na operação de estoque:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível concluir a operação no estoque." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

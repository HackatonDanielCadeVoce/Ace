import { getOperatorContext } from "@/lib/operator-auth";
import {
  AlertOperationsError,
  getAlertOperationsData,
  publishAlertDraft,
  saveAlertDraft,
  withdrawPublishedAlert,
} from "@/lib/alert-operations";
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
    const data = await getAlertOperationsData(context.operator);
    return Response.json(data, { headers: privateNoStoreHeaders() });
  } catch (error) {
    if (error instanceof AlertOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao carregar operações de alertas:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar os alertas." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

export async function POST(request: Request) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
  }
  if (!context.operator.permissionCodes.includes("alerta.publicar")) {
    return Response.json(
      { error: "A permissão alerta.publicar é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "Alertas operacionais estão indisponíveis na sessão de simulação." },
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
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return Response.json(
        { error: "Comando inválido." },
        { status: 400, headers: privateNoStoreHeaders() },
      );
    }
    const command = body as Record<string, unknown>;
    if (command.action === "save") {
      const result = await saveAlertDraft(context.operator, command.draft);
      return Response.json(result, {
        status: 200,
        headers: privateNoStoreHeaders(),
      });
    }
    if (command.action === "publish") {
      const result = await publishAlertDraft(context.operator, command);
      return Response.json(result, {
        status: 200,
        headers: privateNoStoreHeaders(),
      });
    }
    if (command.action === "withdraw") {
      await withdrawPublishedAlert(context.operator, command);
      return Response.json(
        { ok: true },
        { status: 200, headers: privateNoStoreHeaders() },
      );
    }
    return Response.json(
      { error: "Ação de alerta desconhecida." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  } catch (error) {
    if (error instanceof AlertOperationsError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha na operação de alerta:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível concluir a operação no alerta." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

import {
  canManageProtocols,
  getOperatorContext,
} from "@/lib/operator-auth";
import {
  executeProtocolWorkflow,
  parseProtocolWorkflowCommand,
  ProtocolWorkflowError,
} from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface WorkflowRouteProps {
  params: Promise<{ numero: string }>;
}

function noStoreHeaders() {
  return { "Cache-Control": "private, no-store" };
}

export async function POST(request: Request, { params }: WorkflowRouteProps) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      {
        status: context.kind === "unauthenticated" ? 401 : 403,
        headers: noStoreHeaders(),
      },
    );
  }
  if (!canManageProtocols(context.operator)) {
    return Response.json(
      { error: "A permissão protocolo.gerenciar é necessária." },
      { status: 403, headers: noStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "Operações de escrita estão desabilitadas na sessão de simulação." },
      { status: 403, headers: noStoreHeaders() },
    );
  }

  const origin = request.headers.get("origin");
  const expectedOrigin = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).origin
    : new URL(request.url).origin;
  if (!origin || origin !== expectedOrigin) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers: noStoreHeaders() },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json(
      { error: "Envie os dados no formato JSON." },
      { status: 415, headers: noStoreHeaders() },
    );
  }

  try {
    const body: unknown = await request.json();
    const command = parseProtocolWorkflowCommand(body);
    const { numero } = await params;
    const result = await executeProtocolWorkflow(
      context.operator,
      numero,
      command,
      request.headers.get("x-correlation-id") ?? undefined,
    );
    return Response.json(result, {
      status: 200,
      headers: noStoreHeaders(),
    });
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: noStoreHeaders() },
      );
    }

    console.error(
      "Falha na operação de workflow do protocolo:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível aplicar a alteração no protocolo." },
      { status: 500, headers: noStoreHeaders() },
    );
  }
}

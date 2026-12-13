import { getOperatorContext } from "@/lib/operator-auth";
import {
  decideLaudoRequest,
  issueInspectionReport,
} from "@/lib/protocol-inspections";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface ReportsRouteProps {
  params: Promise<{ numero: string }>;
}

export async function POST(request: Request, { params }: ReportsRouteProps) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      {
        status: context.kind === "unauthenticated" ? 401 : 403,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "Emissão de laudos está desabilitada na sessão de simulação." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const expectedOrigin = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).origin
    : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers: noStore },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json(
      { error: "Envie os dados no formato JSON." },
      { status: 415, headers: noStore },
    );
  }

  try {
    const body: unknown = await request.json();
    const { numero } = await params;
    const action =
      typeof body === "object" && body !== null && "action" in body
        ? (body as { action?: unknown }).action
        : undefined;
    if (action === "request.decide") {
      const result = await decideLaudoRequest(context.operator, numero, body);
      return Response.json(result, { status: 200, headers: noStore });
    }
    const result = await issueInspectionReport(
      context.operator,
      numero,
      body,
    );
    return Response.json(result, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: noStore },
      );
    }
    console.error(
      "Falha na emissão de laudo:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível emitir o laudo." },
      { status: 500, headers: noStore },
    );
  }
}

const noStore = { "Cache-Control": "private, no-store" };

import { getOperatorContext } from "@/lib/operator-auth";
import {
  cancelInspection,
  completeInspection,
  scheduleInspection,
} from "@/lib/protocol-inspections";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface InspectionsRouteProps {
  params: Promise<{ numero: string }>;
}

const noStore = { "Cache-Control": "private, no-store" };

export async function POST(request: Request, { params }: InspectionsRouteProps) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      {
        status: context.kind === "unauthenticated" ? 401 : 403,
        headers: noStore,
      },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "Vistorias estão desabilitadas na sessão de simulação." },
      { status: 403, headers: noStore },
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
    if (
      typeof body !== "object" ||
      body === null ||
      !("action" in body) ||
      typeof body.action !== "string"
    ) {
      throw new ProtocolWorkflowError("Comando de vistoria inválido.", 400);
    }

    const { numero } = await params;
    const result =
      body.action === "schedule"
        ? await scheduleInspection(context.operator, numero, body)
        : body.action === "complete"
          ? await completeInspection(context.operator, numero, body)
          : body.action === "cancel"
            ? await cancelInspection(context.operator, numero, body)
            : null;
    if (!result) {
      throw new ProtocolWorkflowError("Comando de vistoria não suportado.", 400);
    }
    return Response.json(result, { headers: noStore });
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: noStore },
      );
    }
    console.error(
      "Falha na operação de vistoria:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível aplicar a operação de vistoria." },
      { status: 500, headers: noStore },
    );
  }
}

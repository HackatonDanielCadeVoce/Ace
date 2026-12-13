import { getOperatorContext } from "@/lib/operator-auth";
import { reviewInspectionFile } from "@/lib/private-file-storage";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface ReviewRouteProps {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: ReviewRouteProps) {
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
      { error: "A revisão de arquivos está desabilitada na sessão de simulação." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const expectedOrigin = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).origin
    : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json(
      { error: "Envie a revisão no formato JSON." },
      { status: 415, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("decision" in body) ||
      !("reason" in body) ||
      (body.decision !== "disponivel" && body.decision !== "bloqueado") ||
      typeof body.reason !== "string"
    ) {
      throw new ProtocolWorkflowError("Decisão de revisão inválida.", 400);
    }

    const { id } = await params;
    await reviewInspectionFile(
      context.operator,
      id,
      body.decision,
      body.reason,
    );
    return Response.json(
      { status: body.decision },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        {
          status: error.status,
          headers: { "Cache-Control": "private, no-store" },
        },
      );
    }
    console.error(
      "Falha na revisão de arquivo privado:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível registrar a revisão do arquivo." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

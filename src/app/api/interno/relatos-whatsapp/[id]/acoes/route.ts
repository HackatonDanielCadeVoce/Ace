import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";
import {
  abrirProtocoloIndividualDeRelato,
  prepararEntregaDeRelato,
  WhatsAppIngestionError,
} from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

function unauthorized(status: number) {
  return Response.json(
    { error: "Autenticação necessária." },
    { status, headers: privateNoStoreHeaders() },
  );
}

export async function POST(
  request: Request,
  routeContext: { params: Promise<{ id: string }> },
) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return unauthorized(context.kind === "unauthenticated" ? 401 : 403);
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

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return Response.json(
        { error: "Ação inválida." },
        { status: 400, headers: privateNoStoreHeaders() },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "Corpo JSON inválido." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }

  const { id } = await routeContext.params;

  try {
    if (body.action === "open_individual_protocol") {
      const result = await abrirProtocoloIndividualDeRelato(context.operator, id);
      return Response.json(result, {
        status: result.created ? 201 : 200,
        headers: privateNoStoreHeaders(),
      });
    }
    if (body.action === "prepare_delivery") {
      const result = await prepararEntregaDeRelato(context.operator, id);
      return Response.json(result, {
        status: 200,
        headers: privateNoStoreHeaders(),
      });
    }
    return Response.json(
      { error: "Ação de relato desconhecida." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  } catch (error) {
    if (error instanceof WhatsAppIngestionError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao executar ação em relato WhatsApp:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível concluir a ação neste relato." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

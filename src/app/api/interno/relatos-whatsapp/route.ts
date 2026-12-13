import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { getOperatorContext } from "@/lib/operator-auth";
import {
  ingerirRelatoChatbot,
  listarRelatosWhatsApp,
  WhatsAppIngestionError,
} from "@/lib/whatsapp-ingestion";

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
    const data = await listarRelatosWhatsApp(context.operator);
    return Response.json(data, { headers: privateNoStoreHeaders() });
  } catch (error) {
    if (error instanceof WhatsAppIngestionError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao listar relatos:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar os relatos." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

export async function POST(request: Request) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Corpo JSON inválido." },
      { status: 400, headers: privateNoStoreHeaders() },
    );
  }

  try {
    const res = await ingerirRelatoChatbot(context.operator, body);
    return Response.json(res, {
      status: res.duplicate ? 200 : 201,
      headers: privateNoStoreHeaders(),
    });
  } catch (error) {
    if (error instanceof WhatsAppIngestionError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha ao ingerir relato do chatbot:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível registrar o relato do chatbot." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

import { getOperatorContext } from "@/lib/operator-auth";
import {
  privateFileMaxSizeBytes,
  uploadDeliveryReceipt,
} from "@/lib/private-file-storage";
import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface ReceiptRouteProps {
  params: Promise<{ id: string }>;
}

export async function POST(request: Request, { params }: ReceiptRouteProps) {
  const context = await getOperatorContext();
  if (context.kind !== "operator") {
    return Response.json(
      { error: "Autenticação necessária." },
      {
        status: context.kind === "unauthenticated" ? 401 : 403,
        headers: privateNoStoreHeaders(),
      },
    );
  }
  if (!context.operator.permissionCodes.includes("entrega.gerenciar")) {
    return Response.json(
      { error: "A permissão entrega.gerenciar é necessária." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (context.operator.simulation) {
    return Response.json(
      { error: "Uploads estão desabilitados na sessão de simulação." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (!isSameOriginRequest(request)) {
    return Response.json(
      { error: "Origem da solicitação não autorizada." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return Response.json(
      { error: "Envie o comprovante como formulário multipart." },
      { status: 415, headers: privateNoStoreHeaders() },
    );
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (
    Number.isFinite(contentLength) &&
    contentLength > privateFileMaxSizeBytes + 65_536
  ) {
    return Response.json(
      { error: "O arquivo não pode exceder 10 MB." },
      { status: 413, headers: privateNoStoreHeaders() },
    );
  }

  try {
    const form = await request.formData();
    const entry = form.get("file");
    if (!entry || typeof entry === "string") {
      throw new ProtocolWorkflowError("Selecione um arquivo.", 400);
    }
    const { id } = await params;
    const metadata = await uploadDeliveryReceipt(context.operator, id, entry);
    return Response.json(metadata, {
      status: 201,
      headers: privateNoStoreHeaders(),
    });
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: privateNoStoreHeaders() },
      );
    }
    console.error(
      "Falha no upload de comprovante privado:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível armazenar o comprovante." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

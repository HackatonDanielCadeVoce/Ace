import { getOperatorContext } from "@/lib/operator-auth";
import {
  privateFileMaxSizeBytes,
  uploadInspectionFile,
} from "@/lib/private-file-storage";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface UploadRouteProps {
  params: Promise<{ numero: string }>;
}

const noStore = { "Cache-Control": "private, no-store" };

export async function POST(request: Request, { params }: UploadRouteProps) {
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
      { error: "Uploads estão desabilitados na sessão de simulação." },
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
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return Response.json(
      { error: "Envie o arquivo como formulário multipart." },
      { status: 415, headers: noStore },
    );
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > privateFileMaxSizeBytes + 65_536) {
    return Response.json(
      { error: "O arquivo não pode exceder 10 MB." },
      { status: 413, headers: noStore },
    );
  }

  try {
    const form = await request.formData();
    const entry = form.get("file");
    const protocolNumber = form.get("protocolNumber");
    const inspectionId = form.get("inspectionId");
    if (
      typeof entry === "string" ||
      !entry ||
      typeof protocolNumber !== "string" ||
      typeof inspectionId !== "string"
    ) {
      throw new ProtocolWorkflowError(
        "Arquivo, protocolo e vistoria são obrigatórios.",
        400,
      );
    }

    const { numero } = await params;
    if (numero !== protocolNumber) {
      throw new ProtocolWorkflowError("Protocolo incompatível.", 400);
    }

    const metadata = await uploadInspectionFile(
      context.operator,
      numero,
      inspectionId,
      entry,
    );
    return Response.json(metadata, { status: 201, headers: noStore });
  } catch (error) {
    if (error instanceof ProtocolWorkflowError) {
      return Response.json(
        { error: error.message },
        { status: error.status, headers: noStore },
      );
    }
    console.error(
      "Falha no upload privado:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível armazenar o arquivo." },
      { status: 500, headers: noStore },
    );
  }
}

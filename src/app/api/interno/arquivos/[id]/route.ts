import { getOperatorContext } from "@/lib/operator-auth";
import { readInspectionFile } from "@/lib/private-file-storage";
import { ProtocolWorkflowError } from "@/lib/protocol-workflow";

export const dynamic = "force-dynamic";

interface FileRouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, { params }: FileRouteProps) {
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

  try {
    const { id } = await params;
    const { metadata, bytes } = await readInspectionFile(context.operator, id);
    const filename = metadata.name.replace(/["\\\r\n]/g, "_");
    const disposition =
      `attachment; filename="${filename.replace(/[^\x20-\x7e]/g, "_")}"; ` +
      `filename*=UTF-8''${encodeURIComponent(metadata.name)}`;

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": disposition,
        "Content-Length": String(metadata.sizeBytes),
        "Content-Security-Policy": "sandbox",
        "Content-Type": metadata.mimeType,
        "X-Content-Type-Options": "nosniff",
      },
    });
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

    const missingFile =
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT";
    console.error(
      "Falha na leitura de arquivo privado:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      {
        error: missingFile
          ? "O conteúdo do arquivo está indisponível; a equipe técnica foi notificada."
          : "Não foi possível ler o arquivo privado.",
      },
      {
        status: missingFile ? 503 : 500,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}

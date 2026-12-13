import { runInternalJsonMutation } from "@/lib/internal-post";
import { incluirRelatoEmEntrega } from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runInternalJsonMutation(
    request,
    {
      errorLogLabel: "Falha ao incluir relato em entrega de materiais:",
      fallbackErrorMessage: "Não foi possível programar a entrega de materiais.",
      successStatus: 201,
    },
    (operator, body) => incluirRelatoEmEntrega(operator, id, body),
  );
}

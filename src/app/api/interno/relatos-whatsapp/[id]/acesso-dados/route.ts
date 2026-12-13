import { runInternalJsonMutation } from "@/lib/internal-post";
import { consultarDadosCompletosRelato } from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runInternalJsonMutation(
    request,
    {
      errorLogLabel: "Falha ao registrar consulta auditada de relato:",
      fallbackErrorMessage: "Não foi possível consultar os dados completos.",
      successStatus: 200,
    },
    (operator, body) => consultarDadosCompletosRelato(operator, id, body),
  );
}

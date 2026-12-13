import { runInternalJsonMutation } from "@/lib/internal-post";
import {
  abrirProtocoloDeRelato,
  type ResultadoAberturaProtocoloRelatoDto,
} from "@/lib/whatsapp-ingestion";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return runInternalJsonMutation<ResultadoAberturaProtocoloRelatoDto>(
    request,
    {
      errorLogLabel: "Falha ao abrir protocolo a partir do relato:",
      fallbackErrorMessage: "Não foi possível abrir o protocolo individual.",
      resolveStatus: (result) => (result.alreadyExists ? 200 : 201),
    },
    (operator, body) => abrirProtocoloDeRelato(operator, id, body),
  );
}

import { canReadProtocols, getOperatorContext } from "@/lib/operator-auth";
import { getProtocolDetail } from "@/lib/protocols";

export const dynamic = "force-dynamic";

interface ProtocolRouteProps {
  params: Promise<{ numero: string }>;
}

export async function GET(_request: Request, { params }: ProtocolRouteProps) {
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

  if (!canReadProtocols(context.operator)) {
    return Response.json(
      { error: "Acesso não autorizado." },
      {
        status: 403,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  const { numero } = await params;
  const protocol = await getProtocolDetail(context.operator, numero);

  if (!protocol) {
    return Response.json(
      { error: "Protocolo não encontrado." },
      {
        status: 404,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  return Response.json(protocol, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

import { getOperatorContext } from "@/lib/operator-auth";
import { getProtocolOperations } from "@/lib/protocol-operations";

export const dynamic = "force-dynamic";

interface OperationsRouteProps {
  params: Promise<{ numero: string }>;
}

export async function GET(_request: Request, { params }: OperationsRouteProps) {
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
      { error: "Operações indisponíveis no modo de simulação." },
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const canManage = context.operator.permissionCodes.includes(
    "protocolo.gerenciar",
  );
  const canInspect = context.operator.permissionCodes.includes(
    "vistoria.gerenciar",
  );
  const canIssue = context.operator.permissionCodes.includes("documento.emitir");
  if (!canManage && !canInspect && !canIssue) {
    return Response.json(
      { error: "Permissão operacional necessária." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const { numero } = await params;
  const data = await getProtocolOperations(context.operator, numero);
  if (!data) {
    return Response.json(
      { error: "Protocolo não encontrado." },
      { status: 404, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return Response.json(
    {
      ...data,
      tasks: canManage ? data.tasks : [],
      forwards: canManage ? data.forwards : [],
      inspections: canInspect ? data.inspections : [],
      requests: canIssue ? data.requests : [],
      documents: canIssue ? data.documents : [],
      files: canInspect || canIssue ? data.files : [],
      options: {
        users: canManage ? data.options.users : [],
        teams: canManage || canInspect ? data.options.teams : [],
        organizations: canManage ? data.options.organizations : [],
        properties: canInspect ? data.options.properties : [],
      },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

import { getDashboardSummary } from "@/lib/dashboard-summary";
import { privateNoStoreHeaders } from "@/lib/internal-api";
import { canAccessArea, getOperatorContext } from "@/lib/operator-auth";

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
  if (!canAccessArea(context.operator, "dashboard")) {
    return Response.json(
      { error: "Permissão insuficiente para acessar o resumo operacional." },
      { status: 403, headers: privateNoStoreHeaders() },
    );
  }

  try {
    const summary = await getDashboardSummary(context.operator);
    return Response.json(summary, { headers: privateNoStoreHeaders() });
  } catch (error) {
    console.error(
      "Falha ao carregar resumo do painel:",
      error instanceof Error ? error.name : "Erro desconhecido",
    );
    return Response.json(
      { error: "Não foi possível carregar o resumo operacional." },
      { status: 500, headers: privateNoStoreHeaders() },
    );
  }
}

import { getOperatorContext } from "@/lib/operator-auth";
import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { adminRemessas, releaseRemessa, manageRemessa, RemessaError } from "@/lib/remessas";
import { ResourceOperationsError } from "@/lib/resource-operations";
export const dynamic = "force-dynamic";
export async function GET() { return handle(); }
export async function POST(request: Request) { return handle(request); }
async function handle(request?: Request) {
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: privateNoStoreHeaders() });
  const context = await getOperatorContext();
  if (context.kind !== "operator") return json({ error: "Autenticação necessária." }, 401);
  if (request && !isSameOriginRequest(request)) return json({ error: "Origem não autorizada." }, 403);
  try {
    if (!request) return json(await adminRemessas(context.operator));
    const body = await request.text();
    if (body.length > 16000) return json({ error: "Solicitação muito grande." }, 413);
    let input;
    try { input = JSON.parse(body); } catch { return json({ error: "JSON inválido." }, 400); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return json({ error: "Dados inválidos." }, 400);
    return json(input.action === "liberar" ? await releaseRemessa(context.operator, input) : await manageRemessa(context.operator, input));
  } catch (error) {
    if (error instanceof RemessaError || error instanceof ResourceOperationsError) return json({ error: error.message }, error.status);
    const code = (error as { code?: string }).code;
    if (code === "23505") return json({ error: "Esta entrega já possui uma remessa. Atualize a lista." }, 409);
    if (["P0001", "23514", "23503"].includes(code || "")) return json({ error: "Operação não permitida pelas regras de estoque ou pelos vínculos da entrega. Confira o saldo disponível." }, 409);
    console.error("Falha de remessa:", error instanceof Error ? error.message : "Erro");
    return json({ error: "Não foi possível processar a remessa." }, 500);
  }
}

import { getOperatorContext } from "@/lib/operator-auth";
import { isSameOriginRequest, privateNoStoreHeaders } from "@/lib/internal-api";
import { isRegistryKind } from "@/lib/registry-definitions";
import { readRegistry, saveRegistry, RegistryError } from "@/lib/registries";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ tipo: string }> };
async function handle(request: Request, context: Context, write: boolean) {
  const json = (data: unknown, status = 200) => Response.json(data, { status, headers: privateNoStoreHeaders() });
  const operator = await getOperatorContext();
  if (operator.kind !== "operator") return json({ error: "Autenticação necessária." }, operator.kind === "unauthenticated" ? 401 : 403);
  const { tipo } = await context.params;
  if (!isRegistryKind(tipo)) return json({ error: "Cadastro inexistente." }, 404);
  if (write && !isSameOriginRequest(request)) return json({ error: "Origem não autorizada." }, 403);
  try {
    if (!write) return json(await readRegistry(operator.operator, tipo, new URL(request.url).searchParams));
    if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ error: "Envie JSON." }, 415);
    const body = await request.text();
    if (Buffer.byteLength(body) > 32768) return json({ error: "Solicitação muito grande." }, 413);
    let payload: unknown;
    try { payload = JSON.parse(body); } catch { return json({ error: "JSON inválido." }, 400); }
    return json(await saveRegistry(operator.operator, tipo, payload), 200);
  } catch (error) {
    if (error instanceof RegistryError) return json({ error: error.message }, error.status);
    const code = (error as { code?: string }).code;
    if (code === "23505") return json({ error: "Já existe um cadastro com esse código ou documento." }, 409);
    if (code === "23514" || code === "23503" || code === "P0001") return json({ error: "A alteração conflita com as regras ou vínculos existentes. Confira os dados e a situação do registro." }, 409);
    console.error("Falha nos cadastros:", error instanceof Error ? error.message : "Erro desconhecido");
    return json({ error: "Não foi possível concluir a operação de cadastro." }, 500);
  }
}
export async function GET(request: Request, context: Context) { return handle(request, context, false); }
export async function POST(request: Request, context: Context) { return handle(request, context, true); }

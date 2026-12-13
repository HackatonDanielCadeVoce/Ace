import { cookies } from "next/headers";
import { openRemessa, readRemessa, executeRemessa, signRemessa, verifyRemessa, RemessaError } from "@/lib/remessas";
import { privateNoStoreHeaders } from "@/lib/internal-api";
export const dynamic = "force-dynamic";
const cookieName = (role: string) => `nexo_remessa_${role}`;
function validOrigin(request: Request) {
  const origins = [process.env.AUTH_URL, process.env.MOBILE_APP_URL];
  if (process.env.NODE_ENV !== "production") origins.push("http://127.0.0.1:5173", "http://localhost:5173");
  return origins.some(value => value && new URL(value).origin === request.headers.get("origin"));
}
export async function GET(request: Request) { return handle(request, false); }
export async function POST(request: Request) { return handle(request, true); }
async function handle(request: Request, write: boolean) {
  const json = (value: unknown, status = 200) => Response.json(value, { status, headers: privateNoStoreHeaders() });
  if (write && !validOrigin(request)) return json({ error: "Origem não autorizada." }, 403);
  const role = new URL(request.url).searchParams.get("papel") === "cidadao" ? "cidadao" : "executor";
  const jar = await cookies();
  try {
    const url = new URL(request.url);
    if (!write && role === "cidadao" && url.searchParams.get("lista") === "1") {
      const items = [];
      for (const cookie of jar.getAll().filter(c => c.name.startsWith("nexo_remessa_cidadao_"))) {
        const saved = verifyRemessa(cookie.value, role);
        if (!saved) continue;
        try { const row = await readRemessa(saved); items.push({ id: row.id, protocolo: row.protocolo, estado: row.estado }); } catch { /* Acessos revogados não são listados. */ }
      }
      return json({ items });
    }
    const id = url.searchParams.get("id");
    const session = verifyRemessa(jar.get(role === "cidadao" && id ? `${cookieName(role)}_${id}` : cookieName(role))?.value, role);
    if (!write) {
      if (!session) return json({ error: "Informe o código recebido pelo WhatsApp." }, 401);
      return json(await readRemessa(session));
    }
    const body = await request.text();
    if (body.length > 6000) return json({ error: "Solicitação muito grande." }, 413);
    let input;
    try { input = JSON.parse(body); } catch { return json({ error: "JSON inválido." }, 400); }
    if (!input || typeof input !== "object" || Array.isArray(input)) return json({ error: "Dados inválidos." }, 400);
    if (input.action === "sair") {
      jar.set(cookieName(role), "", { path: "/api/mobile/remessas", maxAge: 0 });
      return json({ ok: true });
    }
    if (input.action === "entrar") {
      const access = await openRemessa(input.codigo, role);
      jar.set(cookieName(role), signRemessa(access), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/mobile/remessas", maxAge: 86400 });
      if (role === "cidadao") {
        const existing = jar.getAll().filter(c => c.name.startsWith("nexo_remessa_cidadao_"));
        if (existing.length >= 10) jar.set(existing[0].name, "", { path: "/api/mobile/remessas", maxAge: 0 });
        jar.set(`${cookieName(role)}_${access.id}`, signRemessa(access), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/mobile/remessas", maxAge: 86400 });
      }
      return json(await readRemessa(access));
    }
    if (!session) return json({ error: "Acesso expirado. Informe o código novamente." }, 401);
    await executeRemessa(session, input);
    return json(await readRemessa(session));
  } catch (error) {
    if (error instanceof RemessaError) return json({ error: error.message }, error.status);
    if ((error as { code?: string }).code === "P0001") return json({ error: "Não foi possível movimentar os materiais. Contate a Defesa Civil." }, 409);
    console.error("Falha na execução de remessa:", error instanceof Error ? error.message : "Erro");
    return json({ error: "Não foi possível atualizar a entrega." }, 500);
  }
}

import { cookies } from "next/headers";
import { readRemessa, verifyRemessa, RemessaError } from "@/lib/remessas";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const url = new URL(request.url);
  const role = url.searchParams.get("papel") === "cidadao" ? "cidadao" : "executor";
  const id = url.searchParams.get("id");
  const jar = await cookies();
  const name = role === "cidadao" && id ? `nexo_remessa_cidadao_${id}` : `nexo_remessa_${role}`;
  const session = verifyRemessa(jar.get(name)?.value, role);
  if (!session) return Response.json({ error: "Acesso expirado." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let last = "";
      const tick = async () => {
        if (closed || request.signal.aborted) return;
        try {
          const serialized = JSON.stringify(await readRemessa(session));
          if (!closed) controller.enqueue(encoder.encode(serialized !== last ? `data: ${serialized}\n\n` : ": heartbeat\n\n"));
          last = serialized;
        } catch (error) {
          if (!closed) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: error instanceof RemessaError ? error.message : "Conexão interrompida. Reabra a entrega." })}\n\n`));
            closed = true; controller.close();
          }
        }
        if (!closed) timer = setTimeout(tick, 2000);
      };
      request.signal.addEventListener("abort", () => { closed = true; if (timer) clearTimeout(timer); try { controller.close(); } catch { /* stream já encerrado */ } }, { once: true });
      void tick();
    },
    cancel() { closed = true; if (timer) clearTimeout(timer); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no", Connection: "keep-alive" } });
}

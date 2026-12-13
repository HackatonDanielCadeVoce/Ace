import { NextResponse } from "next/server";
import {
  consultarStatusProtocolos,
  criarSolicitacaoLaudoPublico,
  type EntradaLaudoPublico,
  ValidacaoLaudoError,
} from "@/lib/publico-db";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503, headers: CORS_HEADERS });
  }
  const param = new URL(request.url).searchParams.get("protocolos") ?? "";
  const numeros = param
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  try {
    const lista = await consultarStatusProtocolos(numeros);
    return NextResponse.json(lista, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Erro ao consultar protocolos públicos:", error);
    return NextResponse.json(
      { error: "Não foi possível consultar o andamento dos protocolos." },
      { status: 503, headers: CORS_HEADERS },
    );
  }
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503, headers: CORS_HEADERS });
  }
  if (Number(request.headers.get("content-length") || 0) > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "Dados e fotos excedem o limite máximo de 10 MB." }, { status: 413, headers: CORS_HEADERS });
  }

  let body: EntradaLaudoPublico;
  try {
    const leitor = request.body?.getReader();
    const partes: Uint8Array[] = [];
    let bytes = 0;
    if (leitor) {
      try {
        while (true) {
          const { done, value } = await leitor.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > 10 * 1024 * 1024) {
            await leitor.cancel().catch(() => {});
            return NextResponse.json({ error: "Dados e fotos excedem o limite máximo de 10 MB." }, { status: 413, headers: CORS_HEADERS });
          }
          partes.push(value);
        }
      } finally {
        leitor.releaseLock();
      }
    }
    const json: unknown = JSON.parse(Buffer.concat(partes).toString("utf8"));
    if (!json || typeof json !== "object" || Array.isArray(json)) throw new Error("JSON inválido");
    body = json as EntradaLaudoPublico;
  } catch {
    return NextResponse.json({ error: "Corpo JSON inválido." }, { status: 400, headers: CORS_HEADERS });
  }

  try {
    const resultado = await criarSolicitacaoLaudoPublico(body);
    return NextResponse.json(resultado, { status: 201, headers: CORS_HEADERS });
  } catch (error) {
    if (error instanceof ValidacaoLaudoError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: CORS_HEADERS });
    }
    console.error("Erro ao registrar solicitação de laudo:", error);
    return NextResponse.json(
      { error: "Não foi possível registrar o pedido de laudo." },
      { status: 500, headers: CORS_HEADERS },
    );
  }
}

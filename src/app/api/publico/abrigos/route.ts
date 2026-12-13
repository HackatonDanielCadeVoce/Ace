import { NextResponse } from "next/server";
import { listarAbrigosPublicos } from "@/lib/publico-db";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL não configurada." }, { status: 503, headers: CORS_HEADERS });
  }
  try {
    const abrigos = await listarAbrigosPublicos();
    return NextResponse.json(abrigos, { headers: CORS_HEADERS });
  } catch (error) {
    console.error("Erro ao consultar abrigos públicos:", error);
    return NextResponse.json({ error: "Não foi possível consultar abrigos." }, { status: 503, headers: CORS_HEADERS });
  }
}

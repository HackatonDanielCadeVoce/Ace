import { NextResponse } from "next/server";

import { getPostgresPool } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { status: "not_configured", message: "DATABASE_URL não foi configurada." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await getPostgresPool().query<{ connected: number }>(
      "SELECT 1 AS connected",
    );

    if (result.rows[0]?.connected !== 1) {
      throw new Error("A consulta de verificação retornou um resultado inesperado.");
    }

    return NextResponse.json(
      { status: "connected", database: "PostgreSQL" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(
      "Falha na verificação de conexão com PostgreSQL:",
      error instanceof Error ? error.message : "Erro desconhecido",
    );

    return NextResponse.json(
      { status: "unavailable", message: "Não foi possível conectar ao PostgreSQL." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

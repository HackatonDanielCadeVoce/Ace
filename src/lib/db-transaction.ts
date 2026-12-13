import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";

import { getPostgresPool } from "@/lib/db";

export interface TransactionContext {
  correlationId?: string;
  reason?: string;
  userId?: string;
}

export interface TransactionOptions {
  isolationLevel?: "READ COMMITTED" | "REPEATABLE READ" | "SERIALIZABLE";
  readOnly?: boolean;
}

export async function withTransaction<T>(
  context: TransactionContext,
  action: (client: PoolClient) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const client = await getPostgresPool().connect();
  let transactionOpen = false;
  const isolationLevel = options.isolationLevel ?? "READ COMMITTED";
  const accessMode = options.readOnly ? " READ ONLY" : "";

  try {
    await client.query(`BEGIN ISOLATION LEVEL ${isolationLevel}${accessMode}`);
    transactionOpen = true;

    await client.query(
      `SELECT
         set_config('app.usuario_id', $1, true),
         set_config('app.motivo', $2, true),
         set_config('app.correlacao', $3, true)`,
      [context.userId ?? "", context.reason ?? "", context.correlationId ?? randomUUID()],
    );

    const result = await action(client);
    await client.query("COMMIT");
    transactionOpen = false;
    return result;
  } catch (error) {
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error(
          "Falha ao reverter transação PostgreSQL:",
          rollbackError instanceof Error ? rollbackError.message : "Erro desconhecido",
        );
      }
    }

    throw error;
  } finally {
    client.release();
  }
}

export function withReadOnlyTransaction<T>(
  context: TransactionContext,
  action: (client: PoolClient) => Promise<T>,
): Promise<T> {
  return withTransaction(context, action, {
    isolationLevel: "REPEATABLE READ",
    readOnly: true,
  });
}

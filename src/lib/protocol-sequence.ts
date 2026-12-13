import "server-only";

import type { PoolClient } from "pg";

/** Aloca sequencial PRT-AAAA-NNNN protegido por advisory lock na transação. */
export async function allocateNextProtocolNumber(
  client: PoolClient,
): Promise<string> {
  await client.query("SELECT pg_advisory_xact_lock(hashtext('nexo_protocolo_seq'))");
  const ano = new Date().getUTCFullYear();
  const seqRes = await client.query<{ prox: number }>(
    `SELECT coalesce(
       max((regexp_match(numero, '^PRT-[0-9]{4}-([0-9]+)$'))[1]::int),
       400
     ) + 1 AS prox
     FROM dc.protocolo
     WHERE numero ~ ('^PRT-' || $1::text || '-[0-9]+$')`,
    [ano],
  );
  return `PRT-${ano}-${String(seqRes.rows[0].prox).padStart(4, "0")}`;
}

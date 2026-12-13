import "server-only";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";

export type DamageCategory =
  | "cobertura"
  | "estrutura"
  | "bens_domesticos"
  | "infraestrutura"
  | "outro";

export class DamageOperationsError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "DamageOperationsError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const categories = new Set<DamageCategory>([
  "cobertura",
  "estrutura",
  "bens_domesticos",
  "infraestrutura",
  "outro",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredUuid(value: unknown): string {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new DamageOperationsError("Identificador inválido.", 400);
  }
  return value;
}

function requiredText(value: unknown, minLength: number, maxLength: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < minLength ||
    value.length > maxLength
  ) {
    throw new DamageOperationsError("Preencha os campos obrigatórios.", 400);
  }
  return value.trim();
}

function parseQuantity(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (
    typeof value !== "string" ||
    !/^(?:0|[1-9]\d{0,14})(?:\.\d{1,3})?$/.test(value) ||
    Number(value) <= 0
  ) {
    throw new DamageOperationsError("Quantidade inválida.", 400);
  }
  return value;
}

function requireReadPermission(operator: Operator): void {
  if (!operator.permissionCodes.includes("ocorrencia.ler")) {
    throw new DamageOperationsError(
      "A permissão ocorrencia.ler é necessária.",
      403,
    );
  }
}

export async function getDamageOperationsData(
  operator: Operator,
  eventIdValue?: string | null,
) {
  requireReadPermission(operator);
  if (operator.simulation) {
    return {
      simulated: true,
      canVerify: false,
      events: [],
      selectedEventId: null,
      aggregates: [],
      verificationTargets: [],
    };
  }

  if (eventIdValue && !uuidPattern.test(eventIdValue)) {
    throw new DamageOperationsError("Evento inválido.", 400);
  }

  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const events = await client.query<{
      id: string;
      name: string;
      status: string;
      starts_at: Date;
      ends_at: Date | null;
    }>(
      `SELECT id, nome AS name, situacao AS status, inicio AS starts_at, fim AS ends_at
       FROM dc.evento_desastre
       ORDER BY inicio DESC, nome`,
    );
    const selectedEventId =
      events.rows.find((event) => event.id === eventIdValue)?.id ??
      events.rows[0]?.id ??
      null;

    if (!selectedEventId) {
      return {
        simulated: false,
        canVerify: operator.permissionCodes.includes("ocorrencia.escrever"),
        events: [],
        selectedEventId: null,
        aggregates: [],
        verificationTargets: [],
      };
    }

    const scopedOccurrence = `(
      $4::boolean
      OR EXISTS (
        SELECT 1
        FROM dc.protocolo protocol
        LEFT JOIN dc.usuario_interno responsible
          ON responsible.id = protocol.responsavel_id
        WHERE protocol.ocorrencia_id = occurrence.id
          AND (
            responsible.orgao_id = $2
            OR EXISTS (
              SELECT 1 FROM dc.encaminhamento forwarding
              WHERE forwarding.protocolo_id = protocol.id
                AND forwarding.orgao_id = $2
            )
            OR EXISTS (
              SELECT 1
              FROM dc.tarefa_atendimento task
              LEFT JOIN dc.equipe team ON team.id = task.equipe_id
              WHERE task.protocolo_id = protocol.id
                AND (
                  task.responsavel_id = $3
                  OR (team.orgao_id = $2 AND team.ativo)
                )
            )
          )
      )
    )`;
    const scopeValues = [
      selectedEventId,
      operator.organizationId,
      operator.id,
      operator.permissionCodes.includes("ambito.transversal"),
    ];

    const [aggregates, verificationTargets] = await Promise.all([
      client.query<{
        neighborhood: string;
        category: DamageCategory;
        nature: "declarado" | "verificado";
        property_count: string;
      }>(
        `SELECT COALESCE(property_location.bairro, occurrence_location.bairro,
                         'Bairro não informado') AS neighborhood,
                damage.categoria AS category, damage.natureza AS nature,
                COUNT(DISTINCT damage.imovel_id)::text AS property_count
         FROM dc.dano damage
         JOIN dc.ocorrencia occurrence ON occurrence.id = damage.ocorrencia_id
         LEFT JOIN dc.imovel property ON property.id = damage.imovel_id
         LEFT JOIN dc.local property_location ON property_location.id = property.local_id
         JOIN dc.local occurrence_location ON occurrence_location.id = occurrence.local_id
         WHERE occurrence.evento_id = $1
           AND damage.imovel_id IS NOT NULL
           AND ${scopedOccurrence}
         GROUP BY 1, damage.categoria, damage.natureza
         HAVING COUNT(DISTINCT damage.imovel_id) >= 5
         ORDER BY neighborhood, category, nature`,
        scopeValues,
      ),
      client.query<{
        occurrence_id: string;
        protocol_number: string;
        property_id: string;
        neighborhood: string | null;
      }>(
        `SELECT DISTINCT occurrence.id AS occurrence_id,
                protocol.numero AS protocol_number,
                property.id AS property_id,
                property_location.bairro AS neighborhood
         FROM dc.ocorrencia occurrence
         JOIN dc.protocolo protocol ON protocol.ocorrencia_id = occurrence.id
         LEFT JOIN dc.usuario_interno responsible
           ON responsible.id = protocol.responsavel_id
         JOIN dc.imovel property
           ON property.id = occurrence.imovel_id
           OR EXISTS (
             SELECT 1 FROM dc.dano existing_damage
             WHERE existing_damage.ocorrencia_id = occurrence.id
               AND existing_damage.imovel_id = property.id
           )
         LEFT JOIN dc.local property_location ON property_location.id = property.local_id
         WHERE occurrence.evento_id = $1
           AND occurrence.classificacao = 'natural'
           AND ${scopedOccurrence}
         ORDER BY protocol.numero, property.id`,
        scopeValues,
      ),
    ]);

    return {
      simulated: false,
      canVerify: operator.permissionCodes.includes("ocorrencia.escrever"),
      events: events.rows.map((event) => ({
        id: event.id,
        name: event.name,
        status: event.status,
        startsAt: event.starts_at.toISOString(),
        endsAt: event.ends_at?.toISOString() ?? null,
      })),
      selectedEventId,
      aggregates: aggregates.rows.map((row) => ({
        neighborhood: row.neighborhood,
        category: row.category,
        nature: row.nature,
        propertyCount: Number(row.property_count),
      })),
      verificationTargets: verificationTargets.rows.map((row, index) => ({
        occurrenceId: row.occurrence_id,
        protocolNumber: row.protocol_number,
        propertyId: row.property_id,
        neighborhood: row.neighborhood,
        label: `${row.protocol_number} · Imóvel ${index + 1}${
          row.neighborhood ? ` · ${row.neighborhood}` : ""
        }`,
      })),
    };
  });
}

export async function verifyDamage(
  operator: Operator,
  value: unknown,
): Promise<{ id: string }> {
  if (operator.simulation) {
    throw new DamageOperationsError(
      "O registro de danos está desabilitado na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("ocorrencia.escrever")) {
    throw new DamageOperationsError(
      "A permissão ocorrencia.escrever é necessária para verificar danos.",
      403,
    );
  }
  if (!isRecord(value)) {
    throw new DamageOperationsError("Dados do dano inválidos.", 400);
  }

  const eventId = requiredUuid(value.eventId);
  const occurrenceId = requiredUuid(value.occurrenceId);
  const propertyId = requiredUuid(value.propertyId);
  const category = value.category;
  if (typeof category !== "string" || !categories.has(category as DamageCategory)) {
    throw new DamageOperationsError("Categoria de dano inválida.", 400);
  }
  const description = requiredText(value.description, 5, 2000);
  const evaluation = requiredText(value.evaluation, 5, 2000);
  const reason = requiredText(value.reason, 3, 500);
  const quantity = parseQuantity(value.quantity);
  const unit =
    quantity === null
      ? null
      : requiredText(value.unit, 1, 30);

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const occurrence = await client.query(
        `SELECT occurrence.id
         FROM dc.ocorrencia occurrence
         WHERE occurrence.id = $1
           AND occurrence.evento_id = $2
           AND occurrence.classificacao = 'natural'
           AND (
             occurrence.imovel_id = $3
             OR EXISTS (
               SELECT 1 FROM dc.dano existing_damage
               WHERE existing_damage.ocorrencia_id = occurrence.id
                 AND existing_damage.imovel_id = $3
             )
           )
           AND (
             $6::boolean
             OR EXISTS (
               SELECT 1
               FROM dc.protocolo protocol
               LEFT JOIN dc.usuario_interno responsible
                 ON responsible.id = protocol.responsavel_id
               WHERE protocol.ocorrencia_id = occurrence.id
                 AND (
                   responsible.orgao_id = $4
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento forwarding
                     WHERE forwarding.protocolo_id = protocol.id
                       AND forwarding.orgao_id = $4
                   )
                   OR EXISTS (
                     SELECT 1
                     FROM dc.tarefa_atendimento task
                     LEFT JOIN dc.equipe team ON team.id = task.equipe_id
                     WHERE task.protocolo_id = protocol.id
                       AND (
                         task.responsavel_id = $5
                         OR (team.orgao_id = $4 AND team.ativo)
                       )
                   )
                 )
             )
           )
         FOR UPDATE`,
        [
          occurrenceId,
          eventId,
          propertyId,
          operator.organizationId,
          operator.id,
          operator.permissionCodes.includes("ambito.transversal"),
        ],
      );
      if (!occurrence.rowCount) {
        throw new DamageOperationsError(
          "Ocorrência ou imóvel não encontrado no escopo autorizado.",
          404,
        );
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO dc.dano
           (ocorrencia_id, imovel_id, categoria, descricao, quantidade, unidade,
            natureza, avaliado_em, avaliador_id, avaliacao)
         VALUES ($1, $2, $3, $4, $5, $6, 'verificado',
                 clock_timestamp(), $7, $8)
         RETURNING id`,
        [
          occurrenceId,
          propertyId,
          category,
          description,
          quantity,
          unit,
          operator.id,
          evaluation,
        ],
      );
      return { id: inserted.rows[0].id };
    },
  );
}

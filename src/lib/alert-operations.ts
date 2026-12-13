import "server-only";

import type { PoolClient } from "pg";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";

export type AlertSeverity = "informativo" | "atencao" | "alerta" | "emergencia";

export class AlertOperationsError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "AlertOperationsError";
  }
}

interface AlertDraftInput {
  id: string | null;
  expectedUpdatedAt: string | null;
  title: string;
  message: string;
  severity: AlertSeverity;
  sourceId: string;
  eventId: string | null;
  areaIds: string[];
  validFrom: string;
  validUntil: string;
  substituteId: string | null;
}

interface AlertVersionRow {
  id: string;
  status: string;
  updated_at: Date;
  substitute_id: string | null;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const severities = new Set<AlertSeverity>([
  "informativo",
  "atencao",
  "alerta",
  "emergencia",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseUuid(value: unknown, optional = false): string | null {
  if (optional && (value === null || value === "" || value === undefined)) {
    return null;
  }
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new AlertOperationsError("Identificador inválido.", 400);
  }
  return value;
}

function parseTimestamp(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new AlertOperationsError("Informe datas válidas com fuso horário.", 400);
  }
  return new Date(value).toISOString();
}

function parseDraftInput(value: unknown): AlertDraftInput {
  if (!isRecord(value)) {
    throw new AlertOperationsError("Dados do alerta inválidos.", 400);
  }

  const title =
    typeof value.title === "string" ? value.title.trim() : "";
  const message =
    typeof value.message === "string" ? value.message.trim() : "";
  const actionCount = message
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean).length;
  const severity = value.severity;
  const areaValues = value.areaIds;
  if (
    title.length < 3 ||
    title.length > 160 ||
    message.length < 10 ||
    message.length > 5000 ||
    actionCount > 3 ||
    typeof severity !== "string" ||
    !severities.has(severity as AlertSeverity) ||
    !Array.isArray(areaValues) ||
    areaValues.length > 100
  ) {
    throw new AlertOperationsError(
      "Título, mensagem, severidade ou áreas inválidos.",
      400,
    );
  }

  const areaIds = areaValues.map((areaId) => parseUuid(areaId) as string);
  if (new Set(areaIds).size !== areaIds.length) {
    throw new AlertOperationsError("Remova áreas duplicadas.", 400);
  }

  const validFrom = parseTimestamp(value.validFrom);
  const validUntil = parseTimestamp(value.validUntil);
  if (Date.parse(validUntil) <= Date.parse(validFrom)) {
    throw new AlertOperationsError(
      "O fim da validade deve ser posterior ao início.",
      400,
    );
  }

  const id = parseUuid(value.id, true);
  const expectedUpdatedAt =
    value.expectedUpdatedAt === null || value.expectedUpdatedAt === undefined
      ? null
      : parseTimestamp(value.expectedUpdatedAt);
  if (id && !expectedUpdatedAt) {
    throw new AlertOperationsError(
      "A versão esperada é obrigatória para editar um rascunho.",
      400,
    );
  }

  return {
    id,
    expectedUpdatedAt,
    title,
    message,
    severity: severity as AlertSeverity,
    sourceId: parseUuid(value.sourceId) as string,
    eventId: parseUuid(value.eventId, true),
    areaIds,
    validFrom,
    validUntil,
    substituteId: parseUuid(value.substituteId, true),
  };
}

function requiredReason(value: unknown): string {
  if (typeof value !== "string" || value.trim().length < 3 || value.length > 500) {
    throw new AlertOperationsError(
      "Informe um motivo com pelo menos 3 caracteres.",
      400,
    );
  }
  return value.trim();
}

function requireAlertPermission(operator: Operator): void {
  if (!operator.permissionCodes.includes("alerta.publicar")) {
    throw new AlertOperationsError(
      "A permissão alerta.publicar é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    throw new AlertOperationsError(
      "Alertas operacionais estão indisponíveis na sessão de simulação.",
      403,
    );
  }
}

function mapDatabaseError(error: unknown): AlertOperationsError | null {
  if (!isRecord(error) || typeof error.code !== "string") return null;
  if (["40001", "40P01", "23505", "23503", "23514"].includes(error.code)) {
    return new AlertOperationsError(
      "Os dados ou o estado do alerta mudaram. Atualize e tente novamente.",
      409,
    );
  }
  return null;
}

export async function getAlertOperationsData(operator: Operator) {
  if (!operator.permissionCodes.includes("alerta.publicar")) {
    throw new AlertOperationsError(
      "A permissão alerta.publicar é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    return {
      simulated: true,
      sources: [],
      areas: [],
      events: [],
      alerts: [],
    };
  }

  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const [sources, areas, events, alerts] = await Promise.all([
      client.query<{ id: string; name: string }>(
        `SELECT id, nome AS name
         FROM dc.fonte_dados
         WHERE ativo
         ORDER BY nome, id`,
      ),
      client.query<{
        id: string;
        name: string;
        category: string;
        source_id: string;
        source: string;
        valid_from: Date;
        valid_until: Date | null;
      }>(
        `SELECT area.id, area.nome AS name, area.categoria AS category,
                area.fonte_id AS source_id, source.nome AS source,
                area.valida_desde AS valid_from, area.valida_ate AS valid_until
         FROM dc.area_geografica area
         JOIN dc.fonte_dados source ON source.id = area.fonte_id AND source.ativo
         WHERE area.publicavel
           AND area.valida_desde <= clock_timestamp()
           AND (area.valida_ate IS NULL OR area.valida_ate > clock_timestamp())
         ORDER BY area.nome, area.id`,
      ),
      client.query<{
        id: string;
        name: string;
        status: string;
        starts_at: Date;
        ends_at: Date | null;
      }>(
        `SELECT id, nome AS name, situacao AS status,
                inicio AS starts_at, fim AS ends_at
         FROM dc.evento_desastre
         WHERE situacao IN ('monitoramento', 'ativo')
         ORDER BY inicio DESC, nome`,
      ),
      client.query<{
        id: string;
        title: string;
        message: string;
        severity: AlertSeverity;
        status: string;
        source_id: string;
        valid_from: Date;
        valid_until: Date;
        updated_at: Date;
        substitute_id: string | null;
        area_ids: string[];
        event_id: string | null;
      }>(
        `SELECT alert.id, alert.titulo AS title, alert.mensagem AS message,
                alert.severidade AS severity, alert.situacao AS status,
                alert.fonte_id AS source_id,
                alert.valido_desde AS valid_from, alert.valido_ate AS valid_until,
                alert.atualizado_em AS updated_at,
                alert.substitui_id AS substitute_id,
                COALESCE(area_links.area_ids, ARRAY[]::uuid[]) AS area_ids,
                event_links.event_id
         FROM dc.alerta_publico alert
         LEFT JOIN LATERAL (
           SELECT array_agg(link.area_id ORDER BY link.area_id) AS area_ids
           FROM dc.alerta_area link
           WHERE link.alerta_id = alert.id
         ) area_links ON true
         LEFT JOIN LATERAL (
           SELECT link.evento_id AS event_id
           FROM dc.alerta_evento link
           WHERE link.alerta_id = alert.id
           ORDER BY link.evento_id
           LIMIT 1
         ) event_links ON true
         ORDER BY alert.atualizado_em DESC, alert.id
         LIMIT 50`,
      ),
    ]);

    return {
      simulated: false,
      sources: sources.rows,
      areas: areas.rows.map((area) => ({
        ...area,
        validFrom: area.valid_from.toISOString(),
        validUntil: area.valid_until?.toISOString() ?? null,
      })),
      events: events.rows.map((event) => ({
        ...event,
        startsAt: event.starts_at.toISOString(),
        endsAt: event.ends_at?.toISOString() ?? null,
      })),
      alerts: alerts.rows.map((alert) => ({
        ...alert,
        validFrom: alert.valid_from.toISOString(),
        validUntil: alert.valid_until.toISOString(),
        updatedAt: alert.updated_at.toISOString(),
      })),
    };
  });
}

async function validateDraftReferences(
  client: PoolClient,
  input: AlertDraftInput,
  publishing: boolean,
): Promise<void> {
  const source = await client.query(
    `SELECT 1 FROM dc.fonte_dados WHERE id = $1 AND ativo`,
    [input.sourceId],
  );
  if (!source.rowCount) {
    throw new AlertOperationsError(
      "Selecione uma fonte de dados ativa.",
      422,
    );
  }

  if (input.areaIds.length) {
    const areas = await client.query<{
      id: string;
      valid_from: Date;
      valid_until: Date | null;
    }>(
      `SELECT id, valida_desde AS valid_from, valida_ate AS valid_until
       FROM dc.area_geografica
       WHERE id = ANY($1::uuid[])
         AND publicavel
         AND valida_desde <= clock_timestamp()
         AND (valida_ate IS NULL OR valida_ate > clock_timestamp())`,
      [input.areaIds],
    );
    if (areas.rowCount !== input.areaIds.length) {
      throw new AlertOperationsError(
        "Uma ou mais áreas não estão mais válidas para publicação.",
        422,
      );
    }
    if (
      areas.rows.some(
        (area) =>
          Date.parse(input.validFrom) < area.valid_from.getTime() ||
          (area.valid_until &&
            Date.parse(input.validUntil) > area.valid_until.getTime()),
      )
    ) {
      throw new AlertOperationsError(
        "A validade do alerta excede a validade de uma área selecionada.",
        422,
      );
    }
  } else if (publishing) {
    throw new AlertOperationsError(
      "Selecione ao menos uma área pública válida antes de publicar.",
      422,
    );
  }

  if (input.eventId) {
    const event = await client.query(
      `SELECT 1 FROM dc.evento_desastre
       WHERE id = $1 AND situacao IN ('monitoramento', 'ativo')`,
      [input.eventId],
    );
    if (!event.rowCount) {
      throw new AlertOperationsError(
        "O evento selecionado não está mais ativo.",
        422,
      );
    }
  }

  if (publishing && Date.parse(input.validUntil) <= Date.now()) {
    throw new AlertOperationsError(
      "Não é possível publicar um alerta já vencido.",
      422,
    );
  }
}

async function replaceAlertRelations(
  client: PoolClient,
  alertId: string,
  input: AlertDraftInput,
): Promise<void> {
  await client.query(`DELETE FROM dc.alerta_area WHERE alerta_id = $1`, [alertId]);
  await client.query(`DELETE FROM dc.alerta_evento WHERE alerta_id = $1`, [alertId]);
  for (const areaId of input.areaIds) {
    await client.query(
      `INSERT INTO dc.alerta_area (alerta_id, area_id) VALUES ($1, $2)`,
      [alertId, areaId],
    );
  }
  if (input.eventId) {
    await client.query(
      `INSERT INTO dc.alerta_evento (alerta_id, evento_id) VALUES ($1, $2)`,
      [alertId, input.eventId],
    );
  }
}

export async function saveAlertDraft(
  operator: Operator,
  value: unknown,
): Promise<{ id: string; updatedAt: string }> {
  requireAlertPermission(operator);
  const input = parseDraftInput(value);

  try {
    return await withTransaction(
      {
        userId: operator.id,
        reason: `Salvar rascunho de alerta: ${input.title}`,
      },
      async (client) => {
        await validateDraftReferences(client, input, false);
        if (input.substituteId) {
          const previous = await client.query(
            `SELECT 1 FROM dc.alerta_publico
             WHERE id = $1 AND situacao = 'publicado'
             FOR UPDATE`,
            [input.substituteId],
          );
          if (!previous.rowCount) {
            throw new AlertOperationsError(
              "O alerta a substituir não está publicado.",
              409,
            );
          }
        }

        if (input.id) {
          const current = await client.query<AlertVersionRow>(
            `SELECT id, situacao AS status, atualizado_em AS updated_at,
                    substitui_id AS substitute_id
             FROM dc.alerta_publico
             WHERE id = $1
             FOR UPDATE`,
            [input.id],
          );
          const draft = current.rows[0];
          if (!draft || draft.status !== "rascunho") {
            throw new AlertOperationsError(
              "Somente rascunhos podem ser editados.",
              409,
            );
          }
          if (draft.updated_at.toISOString() !== input.expectedUpdatedAt) {
            throw new AlertOperationsError(
              "O rascunho foi alterado por outra pessoa. Atualize a tela.",
              409,
            );
          }
          const updated = await client.query<{ updated_at: Date }>(
            `UPDATE dc.alerta_publico
             SET fonte_id = $2, titulo = $3, mensagem = $4, severidade = $5,
                 valido_desde = $6, valido_ate = $7, substitui_id = $8
             WHERE id = $1
             RETURNING atualizado_em AS updated_at`,
            [
              input.id,
              input.sourceId,
              input.title,
              input.message,
              input.severity,
              input.validFrom,
              input.validUntil,
              input.substituteId,
            ],
          );
          await replaceAlertRelations(client, input.id, input);
          return {
            id: input.id,
            updatedAt: updated.rows[0].updated_at.toISOString(),
          };
        }

        const inserted = await client.query<{ id: string; updated_at: Date }>(
          `INSERT INTO dc.alerta_publico
             (fonte_id, titulo, mensagem, severidade, emitido_em,
              valido_desde, valido_ate, substitui_id)
           VALUES ($1, $2, $3, $4, clock_timestamp(), $5, $6, $7)
           RETURNING id, atualizado_em AS updated_at`,
          [
            input.sourceId,
            input.title,
            input.message,
            input.severity,
            input.validFrom,
            input.validUntil,
            input.substituteId,
          ],
        );
        await replaceAlertRelations(client, inserted.rows[0].id, input);
        return {
          id: inserted.rows[0].id,
          updatedAt: inserted.rows[0].updated_at.toISOString(),
        };
      },
    );
  } catch (error) {
    if (error instanceof AlertOperationsError) throw error;
    const conflict = mapDatabaseError(error);
    if (conflict) throw conflict;
    throw error;
  }
}

export async function publishAlertDraft(
  operator: Operator,
  value: unknown,
): Promise<{ updatedAt: string }> {
  requireAlertPermission(operator);
  if (!isRecord(value)) {
    throw new AlertOperationsError("Dados de publicação inválidos.", 400);
  }
  const id = parseUuid(value.id) as string;
  const expectedUpdatedAt = parseTimestamp(value.expectedUpdatedAt);
  const reason =
    value.reason === undefined || value.reason === null || value.reason === ""
      ? null
      : requiredReason(value.reason);

  try {
    return await withTransaction(
      {
        userId: operator.id,
        reason: reason ?? `Publicar alerta ${id}`,
      },
      async (client) => {
        const current = await client.query<AlertVersionRow>(
          `SELECT id, situacao AS status, atualizado_em AS updated_at,
                  substitui_id AS substitute_id
           FROM dc.alerta_publico
           WHERE id = $1
           FOR UPDATE`,
          [id],
        );
        const draft = current.rows[0];
        if (!draft || draft.status !== "rascunho") {
          throw new AlertOperationsError(
            "Somente rascunhos podem ser publicados.",
            409,
          );
        }
        if (draft.updated_at.toISOString() !== expectedUpdatedAt) {
          throw new AlertOperationsError(
            "O rascunho foi alterado. Atualize antes de publicar.",
            409,
          );
        }
        const areaLinks = await client.query<{ area_id: string }>(
          `SELECT area_id FROM dc.alerta_area WHERE alerta_id = $1`,
          [id],
        );
        const eventLinks = await client.query<{ event_id: string }>(
          `SELECT evento_id AS event_id FROM dc.alerta_evento WHERE alerta_id = $1`,
          [id],
        );
        const alertData = await client.query<{
          source_id: string;
          valid_from: Date;
          valid_until: Date;
        }>(
          `SELECT fonte_id AS source_id, valido_desde AS valid_from,
                  valido_ate AS valid_until
           FROM dc.alerta_publico
           WHERE id = $1`,
          [id],
        );
        const data = alertData.rows[0];
        if (!data) throw new AlertOperationsError("Alerta não encontrado.", 404);
        const input: AlertDraftInput = {
          id,
          expectedUpdatedAt,
          title: "",
          message: "",
          severity: "informativo",
          sourceId: data.source_id,
          eventId: eventLinks.rows[0]?.event_id ?? null,
          areaIds: areaLinks.rows.map((link) => link.area_id),
          validFrom: data.valid_from.toISOString(),
          validUntil: data.valid_until.toISOString(),
          substituteId: draft.substitute_id,
        };
        await validateDraftReferences(client, input, true);

        if (draft.substitute_id && !reason) {
          throw new AlertOperationsError(
            "Informe o motivo da substituição.",
            400,
          );
        }
        const updated = await client.query<{ updated_at: Date }>(
          `UPDATE dc.alerta_publico
           SET situacao = 'publicado', publicado_em = clock_timestamp(),
               publicador_id = $2
           WHERE id = $1
           RETURNING atualizado_em AS updated_at`,
          [id, operator.id],
        );
        if (draft.substitute_id) {
          const retired = await client.query(
            `UPDATE dc.alerta_publico
             SET situacao = 'retirado'
             WHERE id = $1 AND situacao = 'publicado'`,
            [draft.substitute_id],
          );
          if (!retired.rowCount) {
            throw new AlertOperationsError(
              "O alerta anterior deixou de estar publicado; atualize o rascunho.",
              409,
            );
          }
        }
        return { updatedAt: updated.rows[0].updated_at.toISOString() };
      },
    );
  } catch (error) {
    if (error instanceof AlertOperationsError) throw error;
    const conflict = mapDatabaseError(error);
    if (conflict) throw conflict;
    throw error;
  }
}

export async function withdrawPublishedAlert(
  operator: Operator,
  value: unknown,
): Promise<void> {
  requireAlertPermission(operator);
  if (!isRecord(value)) {
    throw new AlertOperationsError("Dados de retirada inválidos.", 400);
  }
  const id = parseUuid(value.id) as string;
  const expectedUpdatedAt = parseTimestamp(value.expectedUpdatedAt);
  const reason = requiredReason(value.reason);

  try {
    await withTransaction(
      { userId: operator.id, reason },
      async (client) => {
        const current = await client.query<AlertVersionRow>(
          `SELECT id, situacao AS status, atualizado_em AS updated_at,
                  substitui_id AS substitute_id
           FROM dc.alerta_publico
           WHERE id = $1
           FOR UPDATE`,
          [id],
        );
        const alert = current.rows[0];
        if (!alert || alert.status !== "publicado") {
          throw new AlertOperationsError(
            "Somente alertas publicados podem ser retirados.",
            409,
          );
        }
        if (alert.updated_at.toISOString() !== expectedUpdatedAt) {
          throw new AlertOperationsError(
            "O alerta foi alterado por outra pessoa. Atualize os dados.",
            409,
          );
        }
        await client.query(
          `UPDATE dc.alerta_publico SET situacao = 'retirado' WHERE id = $1`,
          [id],
        );
      },
    );
  } catch (error) {
    if (error instanceof AlertOperationsError) throw error;
    const conflict = mapDatabaseError(error);
    if (conflict) throw conflict;
    throw error;
  }
}

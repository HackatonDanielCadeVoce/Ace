import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";

import type { Operator } from "@/lib/operator-auth";
import { withTransaction } from "@/lib/db-transaction";

export class ProtocolWorkflowError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422 | 503,
  ) {
    super(message);
    this.name = "ProtocolWorkflowError";
  }
}

type ProtocolStatus =
  | "aberto"
  | "em_analise"
  | "em_execucao"
  | "suspenso"
  | "encerrado"
  | "cancelado";

type TaskStatus = "pendente" | "em_execucao" | "concluida" | "cancelada";
type ForwardStatus =
  | "recebido"
  | "em_execucao"
  | "concluido"
  | "cancelado";

type WorkflowCommand =
  | { action: "status"; status: ProtocolStatus; reason: string | null; expectedUpdatedAt: string }
  | { action: "assign"; responsibleId: string | null; expectedUpdatedAt: string }
  | {
      action: "task.create";
      description: string;
      dueAt: string | null;
      teamId: string | null;
      responsibleId: string | null;
      expectedUpdatedAt: string;
    }
  | {
      action: "task.transition";
      taskId: string;
      itemUpdatedAt: string;
      status: TaskStatus;
      result: string | null;
      expectedUpdatedAt: string;
    }
  | {
      action: "forward.create";
      organizationId: string;
      responsibleId: string | null;
      reason: string;
      dueAt: string | null;
      expectedUpdatedAt: string;
    }
  | {
      action: "forward.transition";
      forwardId: string;
      itemUpdatedAt: string;
      status: ForwardStatus;
      result: string | null;
      expectedUpdatedAt: string;
    };

interface ProtocolRow {
  id: string;
  organization_id: string;
  status: ProtocolStatus;
  updated_at: Date;
}

interface ItemVersionRow {
  id: string;
  status: string;
  updated_at: Date;
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, minLength: number, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= minLength &&
    value.length <= maxLength
  );
}

function parseUuid(value: unknown, optional = false): string | null {
  if (optional && (value === null || value === "")) return null;
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new ProtocolWorkflowError("Identificador inválido.", 400);
  }
  return value;
}

function parseTimestamp(value: unknown, optional = false): string | null {
  if (optional && (value === null || value === "")) return null;
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new ProtocolWorkflowError("Data e hora inválidas.", 400);
  }
  return new Date(value).toISOString();
}

function parseExpectedUpdatedAt(value: unknown): string {
  if (typeof value !== "string") {
    throw new ProtocolWorkflowError("A versão atual do protocolo é obrigatória.", 400);
  }
  return parseTimestamp(value) as string;
}

export function parseProtocolWorkflowCommand(value: unknown): WorkflowCommand {
  if (!isRecord(value) || typeof value.action !== "string") {
    throw new ProtocolWorkflowError("Comando inválido.", 400);
  }

  const expectedUpdatedAt = parseExpectedUpdatedAt(value.expectedUpdatedAt);

  switch (value.action) {
    case "status":
      if (
        !["aberto", "em_analise", "em_execucao", "suspenso", "encerrado", "cancelado"].includes(
          String(value.status),
        ) ||
        (value.reason !== undefined &&
          value.reason !== null &&
          !text(value.reason, 3, 500))
      ) {
        throw new ProtocolWorkflowError("A situação ou o motivo informado é inválido.", 400);
      }
      return {
        action: "status",
        status: value.status as ProtocolStatus,
        reason: typeof value.reason === "string" ? value.reason.trim() : null,
        expectedUpdatedAt,
      };
    case "assign":
      return {
        action: "assign",
        responsibleId: parseUuid(value.responsibleId, true),
        expectedUpdatedAt,
      };
    case "task.create": {
      const description = text(value.description, 3, 1000)
        ? value.description.trim()
        : null;
      const responsibleId = parseUuid(value.responsibleId, true);
      if (value.teamId) throw new ProtocolWorkflowError("Atribuição de equipes foi descontinuada.", 400);
      const teamId = null;
      if (!description || (!responsibleId && !teamId)) {
        throw new ProtocolWorkflowError(
          "Informe uma descrição e um operador responsável.",
          400,
        );
      }
      return {
        action: "task.create",
        description,
        dueAt: parseTimestamp(value.dueAt, true),
        teamId,
        responsibleId,
        expectedUpdatedAt,
      };
    }
    case "task.transition": {
      const status = value.status;
      const result =
        value.result === null || value.result === ""
          ? null
          : text(value.result, 3, 1000)
            ? value.result.trim()
            : null;
      if (
        !["pendente", "em_execucao", "concluida", "cancelada"].includes(
          String(status),
        ) ||
        ((status === "concluida" || status === "cancelada") && !result)
      ) {
        throw new ProtocolWorkflowError(
          "Situação inválida; conclusão ou cancelamento exige resultado.",
          400,
        );
      }
      return {
        action: "task.transition",
        taskId: parseUuid(value.taskId) as string,
        itemUpdatedAt: parseExpectedUpdatedAt(value.itemUpdatedAt),
        status: status as TaskStatus,
        result,
        expectedUpdatedAt,
      };
    }
    case "forward.create": {
      if (!text(value.reason, 3, 1000)) {
        throw new ProtocolWorkflowError("O motivo do encaminhamento é obrigatório.", 400);
      }
      return {
        action: "forward.create",
        organizationId: parseUuid(value.organizationId) as string,
        responsibleId: parseUuid(value.responsibleId, true),
        reason: value.reason.trim(),
        dueAt: parseTimestamp(value.dueAt, true),
        expectedUpdatedAt,
      };
    }
    case "forward.transition": {
      const status = value.status;
      const result =
        value.result === null || value.result === ""
          ? null
          : text(value.result, 3, 1000)
            ? value.result.trim()
            : null;
      if (
        !["recebido", "em_execucao", "concluido", "cancelado"].includes(
          String(status),
        ) ||
        ((status === "concluido" || status === "cancelado") && !result)
      ) {
        throw new ProtocolWorkflowError(
          "Situação inválida; conclusão ou cancelamento exige resultado.",
          400,
        );
      }
      return {
        action: "forward.transition",
        forwardId: parseUuid(value.forwardId) as string,
        itemUpdatedAt: parseExpectedUpdatedAt(value.itemUpdatedAt),
        status: status as ForwardStatus,
        result,
        expectedUpdatedAt,
      };
    }
    default:
      throw new ProtocolWorkflowError("Comando não suportado.", 400);
  }
}

function scopedProtocolQuery(operator: Operator) {
  return {
    text: `SELECT p.id, p.situacao AS status, p.atualizado_em AS updated_at,
                  u.orgao_id AS organization_id
           FROM dc.protocolo p
           JOIN dc.ocorrencia o ON o.id = p.ocorrencia_id
           LEFT JOIN dc.usuario_interno u ON u.id = p.responsavel_id
           WHERE p.numero = $1
             AND (
               $4::boolean
               OR u.orgao_id = $2
               OR EXISTS (
                 SELECT 1 FROM dc.encaminhamento e
                 WHERE e.protocolo_id = p.id AND e.orgao_id = $2
               )
               OR EXISTS (
                 SELECT 1
                 FROM dc.tarefa_atendimento t
                 LEFT JOIN dc.equipe eq ON eq.id = t.equipe_id
                 WHERE t.protocolo_id = p.id
                   AND (
                     t.responsavel_id = $3
                     OR (eq.orgao_id = $2 AND eq.ativo)
                   )
               )
             )
           FOR UPDATE OF p`,
    values: [
      "",
      operator.organizationId,
      operator.id,
      operator.permissionCodes.includes("ambito.transversal"),
    ],
  };
}

async function ensureActiveUser(
  client: PoolClient,
  userId: string,
  organizationId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM dc.usuario_interno
     WHERE id = $1 AND orgao_id = $2 AND ativo`,
    [userId, organizationId],
  );
  if (!result.rowCount) {
    throw new ProtocolWorkflowError(
      "A pessoa selecionada não é um operador ativo do órgão autorizado.",
      422,
    );
  }
}

async function ensureActiveTeam(
  client: PoolClient,
  teamId: string,
  organizationId: string,
): Promise<void> {
  const result = await client.query(
    `SELECT 1 FROM dc.equipe WHERE id = $1 AND orgao_id = $2 AND ativo`,
    [teamId, organizationId],
  );
  if (!result.rowCount) {
    throw new ProtocolWorkflowError(
      "A equipe selecionada não pertence ao órgão autorizado ou está inativa.",
      422,
    );
  }
}

export async function touchProtocol(
  client: PoolClient,
  protocolId: string,
): Promise<Date> {
  const result = await client.query<{ updated_at: Date }>(
    `UPDATE dc.protocolo SET responsavel_id = responsavel_id
     WHERE id = $1 RETURNING atualizado_em AS updated_at`,
    [protocolId],
  );
  return result.rows[0].updated_at;
}

async function ensureNoPendingActions(
  client: PoolClient,
  protocolId: string,
): Promise<void> {
  const result = await client.query<{ pending: boolean }>(
    `SELECT
       EXISTS (
         SELECT 1 FROM dc.tarefa_atendimento
         WHERE protocolo_id = $1 AND situacao NOT IN ('concluida', 'cancelada')
       )
       OR EXISTS (
         SELECT 1 FROM dc.encaminhamento
         WHERE protocolo_id = $1 AND situacao NOT IN ('concluido', 'cancelado')
       ) AS pending`,
    [protocolId],
  );
  if (result.rows[0]?.pending) {
    throw new ProtocolWorkflowError(
      "Conclua ou cancele as tarefas e encaminhamentos antes de encerrar o protocolo.",
      409,
    );
  }
}

function databaseConflict(error: unknown): ProtocolWorkflowError | null {
  if (!isRecord(error) || typeof error.code !== "string") return null;
  if (["40001", "40P01", "23505", "23503", "23514"].includes(error.code)) {
    return new ProtocolWorkflowError(
      "O estado atual do protocolo impede esta operação. Atualize os dados e tente novamente.",
      409,
    );
  }
  return null;
}

export async function executeProtocolWorkflow(
  operator: Operator,
  protocolNumber: string,
  command: WorkflowCommand,
  correlationId?: string,
): Promise<{ updatedAt: string; itemId?: string }> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "Operações de escrita estão desabilitadas na sessão de simulação.",
      403,
    );
  }

  const reason =
    command.action === "status" || command.action === "forward.create"
      ? command.reason ?? `Workflow do protocolo ${protocolNumber}: ${command.action}`
      : `Workflow do protocolo ${protocolNumber}: ${command.action}`;

  try {
    return await withTransaction(
      {
        userId: operator.id,
        reason,
        correlationId:
          correlationId && uuidPattern.test(correlationId)
            ? correlationId
            : randomUUID(),
      },
      async (client) => {
        const scopedQuery = scopedProtocolQuery(operator);
        scopedQuery.values[0] = protocolNumber;
        const protocolResult = await client.query<ProtocolRow>(
          scopedQuery.text,
          scopedQuery.values,
        );
        const protocol = protocolResult.rows[0];
        if (!protocol) {
          throw new ProtocolWorkflowError("Protocolo não encontrado.", 404);
        }
        if (
          protocol.updated_at.toISOString() !== command.expectedUpdatedAt
        ) {
          throw new ProtocolWorkflowError(
            "O protocolo foi alterado por outra pessoa. Atualize os dados antes de continuar.",
            409,
          );
        }
        if (["encerrado", "cancelado"].includes(protocol.status)) {
          const canReopen =
            command.action === "status" &&
            !["encerrado", "cancelado"].includes(command.status);
          if (!canReopen) {
            throw new ProtocolWorkflowError(
              "O protocolo está encerrado. Reabra-o antes de alterar suas ações.",
              409,
            );
          }
        }

        if (command.action === "status") {
          const terminal = ["encerrado", "cancelado"].includes(command.status);
          const reopening = ["encerrado", "cancelado"].includes(protocol.status) && !terminal;
          if ((terminal || reopening) && !command.reason) {
            throw new ProtocolWorkflowError(
              "Motivo obrigatório para encerrar, cancelar ou reabrir o protocolo.",
              400,
            );
          }
          if (["encerrado", "cancelado"].includes(command.status)) {
            await ensureNoPendingActions(client, protocol.id);
          }
          const result = await client.query<{ updated_at: Date }>(
            `UPDATE dc.protocolo
             SET situacao = $2,
                 encerrado_em = CASE
                   WHEN $2 IN ('encerrado', 'cancelado') THEN clock_timestamp()
                   ELSE NULL
                 END,
                 motivo_encerramento = CASE
                   WHEN $2 IN ('encerrado', 'cancelado') THEN $3
                   ELSE NULL
                 END
             WHERE id = $1
             RETURNING atualizado_em AS updated_at`,
            [protocol.id, command.status, command.reason],
          );
          return { updatedAt: result.rows[0].updated_at.toISOString() };
        }

        if (command.action === "assign") {
          if (command.responsibleId) {
            await ensureActiveUser(
              client,
              command.responsibleId,
              operator.organizationId,
            );
          }
          const result = await client.query<{ updated_at: Date }>(
            `UPDATE dc.protocolo
             SET responsavel_id = $2
             WHERE id = $1
             RETURNING atualizado_em AS updated_at`,
            [protocol.id, command.responsibleId],
          );
          return { updatedAt: result.rows[0].updated_at.toISOString() };
        }

        if (protocol.status === "encerrado" || protocol.status === "cancelado") {
          throw new ProtocolWorkflowError(
            "Não é possível adicionar ações a um protocolo encerrado.",
            409,
          );
        }

        if (command.action === "task.create") {
          if (command.responsibleId) {
            await ensureActiveUser(
              client,
              command.responsibleId,
              operator.organizationId,
            );
          }
          if (command.teamId) {
            await ensureActiveTeam(client, command.teamId, operator.organizationId);
          }
          const result = await client.query<{ id: string }>(
            `INSERT INTO dc.tarefa_atendimento
               (protocolo_id, responsavel_id, equipe_id, descricao, prazo)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING id`,
            [
              protocol.id,
              command.responsibleId,
              command.teamId,
              command.description,
              command.dueAt,
            ],
          );
          return {
            updatedAt: (await touchProtocol(client, protocol.id)).toISOString(),
            itemId: result.rows[0].id,
          };
        }

        if (command.action === "task.transition") {
          const current = await client.query<ItemVersionRow>(
            `SELECT id, situacao AS status, atualizado_em AS updated_at
             FROM dc.tarefa_atendimento
             WHERE id = $1 AND protocolo_id = $2
             FOR UPDATE`,
            [command.taskId, protocol.id],
          );
          const task = current.rows[0];
          if (!task) throw new ProtocolWorkflowError("Tarefa não encontrada.", 404);
          if (task.updated_at.toISOString() !== command.itemUpdatedAt) {
            throw new ProtocolWorkflowError(
              "A tarefa foi alterada por outra pessoa. Atualize os dados.",
              409,
            );
          }
          if (task.status === "concluida" || task.status === "cancelada") {
            throw new ProtocolWorkflowError("A tarefa já foi finalizada.", 409);
          }
          await client.query(
            `UPDATE dc.tarefa_atendimento
             SET situacao = $2,
                 iniciada_em = CASE
                   WHEN $2 = 'em_execucao' THEN COALESCE(iniciada_em, clock_timestamp())
                   ELSE iniciada_em
                 END,
                 concluida_em = CASE
                   WHEN $2 IN ('concluida', 'cancelada') THEN clock_timestamp()
                   ELSE NULL
                 END,
                 resultado = $3
             WHERE id = $1`,
            [command.taskId, command.status, command.result],
          );
          const updatedAt = await touchProtocol(client, protocol.id);
          return { updatedAt: updatedAt.toISOString(), itemId: command.taskId };
        }

        if (command.action === "forward.create") {
          const organization = await client.query(
            `SELECT 1 FROM dc.orgao
             WHERE id = $1 AND ativo AND id <> $2`,
            [command.organizationId, operator.organizationId],
          );
          if (!organization.rowCount) {
            throw new ProtocolWorkflowError(
              "Selecione outro órgão ativo para encaminhar o protocolo.",
              422,
            );
          }
          if (command.responsibleId) {
            await ensureActiveUser(
              client,
              command.responsibleId,
              command.organizationId,
            );
          }
          const result = await client.query<{ id: string }>(
            `INSERT INTO dc.encaminhamento
               (protocolo_id, orgao_id, responsavel_id, motivo, enviado_em, prazo)
             VALUES ($1, $2, $3, $4, clock_timestamp(), $5)
             RETURNING id`,
            [
              protocol.id,
              command.organizationId,
              command.responsibleId,
              command.reason,
              command.dueAt,
            ],
          );
          return {
            updatedAt: (await touchProtocol(client, protocol.id)).toISOString(),
            itemId: result.rows[0].id,
          };
        }

        const current = await client.query<ItemVersionRow>(
          `SELECT id, situacao AS status, atualizado_em AS updated_at
           FROM dc.encaminhamento
           WHERE id = $1 AND protocolo_id = $2
           FOR UPDATE`,
          [command.forwardId, protocol.id],
        );
        const forward = current.rows[0];
        if (!forward) {
          throw new ProtocolWorkflowError("Encaminhamento não encontrado.", 404);
        }
        if (forward.updated_at.toISOString() !== command.itemUpdatedAt) {
          throw new ProtocolWorkflowError(
            "O encaminhamento foi alterado por outra pessoa. Atualize os dados.",
            409,
          );
        }
        if (forward.status === "concluido" || forward.status === "cancelado") {
          throw new ProtocolWorkflowError(
            "O encaminhamento já foi finalizado.",
            409,
          );
        }
        await client.query(
          `UPDATE dc.encaminhamento
           SET situacao = $2,
               concluido_em = CASE
                 WHEN $2 IN ('concluido', 'cancelado') THEN clock_timestamp()
                 ELSE NULL
               END,
               resultado = $3
           WHERE id = $1`,
          [command.forwardId, command.status, command.result],
        );
        return {
          updatedAt: (await touchProtocol(client, protocol.id)).toISOString(),
          itemId: command.forwardId,
        };
      },
      { isolationLevel: "READ COMMITTED" },
    );
  } catch (error) {
    const mapped = databaseConflict(error);
    if (mapped) throw mapped;
    throw error;
  }
}

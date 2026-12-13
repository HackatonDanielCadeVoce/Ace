import "server-only";

import type { PoolClient } from "pg";

import type { Operator } from "@/lib/operator-auth";
import { withTransaction } from "@/lib/db-transaction";
import {
  ProtocolWorkflowError,
  touchProtocol,
} from "@/lib/protocol-workflow";

interface InspectionProtocolRow {
  id: string;
  status: string;
  updated_at: Date;
}

interface InspectionRow {
  id: string;
  property_id: string;
  status: string;
  updated_at: Date;
}

interface ReportDocumentRow {
  id: string;
  number: string;
  version: number;
  updated_at: Date;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, minLength: number, maxLength: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < minLength ||
    value.length > maxLength
  ) {
    throw new ProtocolWorkflowError("Preencha os campos obrigatórios.", 400);
  }
  return value.trim();
}

function uuid(value: unknown): string {
  if (
    typeof value !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  ) {
    throw new ProtocolWorkflowError("Identificador inválido.", 400);
  }
  return value;
}

function timestamp(value: unknown, future = false): string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    ) ||
    !Number.isFinite(Date.parse(value))
  ) {
    throw new ProtocolWorkflowError("Data e hora inválidas.", 400);
  }
  const parsed = new Date(value);
  if (future && parsed.getTime() <= Date.now()) {
    throw new ProtocolWorkflowError("A vistoria deve ser agendada para o futuro.", 400);
  }
  return parsed.toISOString();
}

function expectedVersion(value: unknown): string {
  return timestamp(value);
}

async function lockProtocol(
  client: PoolClient,
  operator: Operator,
  number: string,
  expectedUpdatedAt: string,
): Promise<InspectionProtocolRow> {
  const result = await client.query<InspectionProtocolRow>(
    `SELECT p.id, p.situacao AS status, p.atualizado_em AS updated_at
     FROM dc.protocolo p
     JOIN dc.ocorrencia o ON o.id = p.ocorrencia_id
     LEFT JOIN dc.usuario_interno responsavel ON responsavel.id = p.responsavel_id
     WHERE p.numero = $1
       AND o.classificacao = 'individual'
       AND (
         $4::boolean
         OR responsavel.orgao_id = $2
         OR EXISTS (
           SELECT 1 FROM dc.encaminhamento e
           WHERE e.protocolo_id = p.id AND e.orgao_id = $2
         )
         OR EXISTS (
           SELECT 1
           FROM dc.tarefa_atendimento t
           LEFT JOIN dc.equipe eq ON eq.id = t.equipe_id
           WHERE t.protocolo_id = p.id
             AND (t.responsavel_id = $3 OR (eq.orgao_id = $2 AND eq.ativo))
         )
       )
     FOR UPDATE OF p`,
    [
      number,
      operator.organizationId,
      operator.id,
      operator.permissionCodes.includes("ambito.transversal"),
    ],
  );
  const protocol = result.rows[0];
  if (!protocol) throw new ProtocolWorkflowError("Protocolo não encontrado.", 404);
  if (protocol.updated_at.toISOString() !== expectedUpdatedAt) {
    throw new ProtocolWorkflowError(
      "O protocolo foi alterado por outra pessoa. Atualize os dados.",
      409,
    );
  }
  if (protocol.status === "encerrado" || protocol.status === "cancelado") {
    throw new ProtocolWorkflowError("O protocolo está encerrado.", 409);
  }
  return protocol;
}

function requireInspectionPermission(operator: Operator): void {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "Vistorias e laudos estão desabilitados na sessão de simulação.",
      403,
    );
  }
}

export async function scheduleInspection(
  operator: Operator,
  protocolNumber: string,
  input: unknown,
): Promise<{ inspectionId: string; updatedAt: string }> {
  requireInspectionPermission(operator);
  if (!operator.permissionCodes.includes("vistoria.gerenciar")) {
    throw new ProtocolWorkflowError(
      "A permissão vistoria.gerenciar é necessária.",
      403,
    );
  }
  if (!isRecord(input)) {
    throw new ProtocolWorkflowError("Dados da vistoria inválidos.", 400);
  }

  const expectedUpdatedAt = expectedVersion(input.expectedUpdatedAt);
  const propertyId = uuid(input.propertyId);
  if (input.teamId) throw new ProtocolWorkflowError("Atribuição de equipes foi descontinuada.", 400);
  const scheduledAt = timestamp(input.scheduledAt, true);

  return withTransaction(
    {
      userId: operator.id,
      reason: requiredText(input.reason, 3, 500),
    },
    async (client) => {
      const protocol = await lockProtocol(
        client,
        operator,
        protocolNumber,
        expectedUpdatedAt,
      );
      const property = await client.query(
        `SELECT 1
         FROM dc.ocorrencia
         WHERE id = (
           SELECT ocorrencia_id FROM dc.protocolo WHERE id = $1
         )
           AND imovel_id = $2
         UNION ALL
         SELECT 1
         FROM dc.dano
         WHERE ocorrencia_id = (
           SELECT ocorrencia_id FROM dc.protocolo WHERE id = $1
         )
           AND imovel_id = $2
         LIMIT 1`,
        [protocol.id, propertyId],
      );
      if (!property.rowCount) {
        throw new ProtocolWorkflowError(
          "O imóvel não está vinculado à ocorrência deste protocolo.",
          422,
        );
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO dc.vistoria
           (protocolo_id, imovel_id, responsavel_id, agendada_em, situacao)
         VALUES ($1, $2, $3, $4, 'agendada')
         RETURNING id`,
        [protocol.id, propertyId, operator.id, scheduledAt],
      );
      const updatedAt = await touchProtocol(client, protocol.id);
      return {
        inspectionId: inserted.rows[0].id,
        updatedAt: updatedAt.toISOString(),
      };
    },
  );
}

export async function completeInspection(
  operator: Operator,
  protocolNumber: string,
  input: unknown,
): Promise<{ updatedAt: string }> {
  requireInspectionPermission(operator);
  if (!operator.permissionCodes.includes("vistoria.gerenciar")) {
    throw new ProtocolWorkflowError(
      "A permissão vistoria.gerenciar é necessária.",
      403,
    );
  }
  if (!isRecord(input)) {
    throw new ProtocolWorkflowError("Dados da vistoria inválidos.", 400);
  }

  const expectedUpdatedAt = expectedVersion(input.expectedUpdatedAt);
  const inspectionId = uuid(input.inspectionId);
  const itemUpdatedAt = expectedVersion(input.itemUpdatedAt);
  const conclusions = requiredText(input.conclusions, 10, 5000);
  const recommendations = requiredText(input.recommendations, 10, 5000);

  return withTransaction(
    {
      userId: operator.id,
      reason: requiredText(input.reason, 3, 500),
    },
    async (client) => {
      const protocol = await lockProtocol(
        client,
        operator,
        protocolNumber,
        expectedUpdatedAt,
      );
      const current = await client.query<InspectionRow>(
        `SELECT id, imovel_id AS property_id, situacao AS status,
                atualizado_em AS updated_at
         FROM dc.vistoria
         WHERE id = $1 AND protocolo_id = $2
         FOR UPDATE`,
        [inspectionId, protocol.id],
      );
      const inspection = current.rows[0];
      if (!inspection) throw new ProtocolWorkflowError("Vistoria não encontrada.", 404);
      if (inspection.updated_at.toISOString() !== itemUpdatedAt) {
        throw new ProtocolWorkflowError(
          "A vistoria foi alterada por outra pessoa. Atualize os dados.",
          409,
        );
      }
      if (inspection.status !== "agendada") {
        throw new ProtocolWorkflowError(
          "Somente vistorias agendadas podem ser realizadas.",
          409,
        );
      }
      await client.query(
        `UPDATE dc.vistoria
         SET situacao = 'realizada',
             realizada_em = clock_timestamp(),
             conclusoes = $2,
             recomendacoes = $3
         WHERE id = $1`,
        [inspectionId, conclusions, recommendations],
      );
      return {
        updatedAt: (await touchProtocol(client, protocol.id)).toISOString(),
      };
    },
  );
}

export async function cancelInspection(
  operator: Operator,
  protocolNumber: string,
  input: unknown,
): Promise<{ updatedAt: string }> {
  requireInspectionPermission(operator);
  if (!operator.permissionCodes.includes("vistoria.gerenciar")) {
    throw new ProtocolWorkflowError(
      "A permissão vistoria.gerenciar é necessária.",
      403,
    );
  }
  if (!isRecord(input)) {
    throw new ProtocolWorkflowError("Dados da vistoria inválidos.", 400);
  }

  const expectedUpdatedAt = expectedVersion(input.expectedUpdatedAt);
  const inspectionId = uuid(input.inspectionId);
  const itemUpdatedAt = expectedVersion(input.itemUpdatedAt);
  const reason = requiredText(input.reason, 3, 500);

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const protocol = await lockProtocol(
        client,
        operator,
        protocolNumber,
        expectedUpdatedAt,
      );
      const current = await client.query<InspectionRow>(
        `SELECT id, imovel_id AS property_id, situacao AS status,
                atualizado_em AS updated_at
         FROM dc.vistoria
         WHERE id = $1 AND protocolo_id = $2
         FOR UPDATE`,
        [inspectionId, protocol.id],
      );
      const inspection = current.rows[0];
      if (!inspection) throw new ProtocolWorkflowError("Vistoria não encontrada.", 404);
      if (inspection.updated_at.toISOString() !== itemUpdatedAt) {
        throw new ProtocolWorkflowError(
          "A vistoria foi alterada por outra pessoa. Atualize os dados.",
          409,
        );
      }
      if (inspection.status === "realizada" || inspection.status === "cancelada") {
        throw new ProtocolWorkflowError(
          "A vistoria realizada ou cancelada não pode ser cancelada novamente.",
          409,
        );
      }
      await client.query(
        `UPDATE dc.vistoria SET situacao = 'cancelada' WHERE id = $1`,
        [inspectionId],
      );
      return {
        updatedAt: (await touchProtocol(client, protocol.id)).toISOString(),
      };
    },
  );
}

export async function issueInspectionReport(
  operator: Operator,
  protocolNumber: string,
  input: unknown,
): Promise<{ documentId: string; version: number; updatedAt: string }> {
  requireInspectionPermission(operator);
  if (!operator.permissionCodes.includes("documento.emitir")) {
    throw new ProtocolWorkflowError("A permissão documento.emitir é necessária.", 403);
  }
  if (!isRecord(input)) {
    throw new ProtocolWorkflowError("Dados do laudo inválidos.", 400);
  }

  const expectedUpdatedAt = expectedVersion(input.expectedUpdatedAt);
  const inspectionId = uuid(input.inspectionId);
  const requestId = uuid(input.requestId);
  const fileId = uuid(input.fileId);
  const substituteDocumentId =
    input.substituteDocumentId === null || input.substituteDocumentId === undefined
      ? null
      : uuid(input.substituteDocumentId);
  const itemUpdatedAt = substituteDocumentId
    ? expectedVersion(input.itemUpdatedAt)
    : null;
  const number = substituteDocumentId
    ? null
    : requiredText(input.number, 2, 80);

  if (number && !/^[A-Za-z0-9][A-Za-z0-9._/-]{1,79}$/.test(number)) {
    throw new ProtocolWorkflowError(
      "Informe um número de laudo válido conforme o padrão institucional.",
      400,
    );
  }

  return withTransaction(
    {
      userId: operator.id,
      reason: requiredText(input.reason, 3, 500),
    },
    async (client) => {
      const protocol = await lockProtocol(
        client,
        operator,
        protocolNumber,
        expectedUpdatedAt,
      );
      const inspectionResult = await client.query<InspectionRow>(
        `SELECT id, imovel_id AS property_id, situacao AS status,
                atualizado_em AS updated_at
         FROM dc.vistoria
         WHERE id = $1 AND protocolo_id = $2
         FOR UPDATE`,
        [inspectionId, protocol.id],
      );
      const inspection = inspectionResult.rows[0];
      if (!inspection || inspection.status !== "realizada") {
        throw new ProtocolWorkflowError(
          "O laudo exige uma vistoria realizada neste protocolo.",
          422,
        );
      }

      const requestResult = await client.query<{ property_id: string; status: string }>(
        `SELECT imovel_id AS property_id, situacao AS status
         FROM dc.solicitacao_laudo
         WHERE id = $1 AND protocolo_id = $2
         FOR UPDATE`,
        [requestId, protocol.id],
      );
      const laudoRequest = requestResult.rows[0];
      if (
        !laudoRequest ||
        !["deferida", "atendida"].includes(laudoRequest.status) ||
        laudoRequest.property_id !== inspection.property_id
      ) {
        throw new ProtocolWorkflowError(
          "O laudo exige solicitação deferida para o mesmo imóvel e protocolo.",
          422,
        );
      }

      const fileResult = await client.query(
        `SELECT 1
         FROM dc.arquivo
         JOIN dc.vistoria_arquivo ON vistoria_arquivo.arquivo_id = arquivo.id
         WHERE arquivo.id = $1
           AND vistoria_arquivo.vistoria_id = $2
           AND arquivo.situacao = 'disponivel'`,
        [fileId, inspectionId],
      );
      if (!fileResult.rowCount) {
        throw new ProtocolWorkflowError(
          "Anexe um arquivo revisado e disponível nesta vistoria.",
          422,
        );
      }

      let documentNumber = number;
      let version = 1;
      if (substituteDocumentId) {
        const previousResult = await client.query<ReportDocumentRow>(
          `SELECT id, numero AS number, versao AS version,
                  atualizado_em AS updated_at
           FROM dc.documento_emitido
           WHERE id = $1 AND protocolo_id = $2 AND tipo = 'laudo'
           FOR UPDATE`,
          [substituteDocumentId, protocol.id],
        );
        const previous = previousResult.rows[0];
        if (!previous) {
          throw new ProtocolWorkflowError(
            "Laudo a retificar não encontrado neste protocolo.",
            404,
          );
        }
        if (previous.updated_at.toISOString() !== itemUpdatedAt) {
          throw new ProtocolWorkflowError(
            "O laudo foi alterado. Atualize os dados antes de retificar.",
            409,
          );
        }
        const hasNewerVersion = await client.query(
          `SELECT 1 FROM dc.documento_emitido
           WHERE protocolo_id = $1 AND tipo = 'laudo'
             AND numero = $2 AND versao > $3`,
          [protocol.id, previous.number, previous.version],
        );
        if (hasNewerVersion.rowCount) {
          throw new ProtocolWorkflowError(
            "Somente a versão vigente pode ser retificada.",
            409,
          );
        }
        documentNumber = previous.number;
        version = previous.version + 1;
      }

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO dc.documento_emitido
           (protocolo_id, vistoria_id, solicitacao_laudo_id, tipo, numero,
            versao, emitido_em, emissor_id, arquivo_id, substitui_id)
         VALUES ($1, $2, $3, 'laudo', $4, $5, clock_timestamp(), $6, $7, $8)
         RETURNING id`,
        [
          protocol.id,
          inspectionId,
          requestId,
          documentNumber,
          version,
          operator.id,
          fileId,
          substituteDocumentId,
        ],
      );
      const updatedAt = await touchProtocol(client, protocol.id);
      return {
        documentId: inserted.rows[0].id,
        version,
        updatedAt: updatedAt.toISOString(),
      };
    },
  );
}

export async function decideLaudoRequest(
  operator: Operator,
  protocolNumber: string,
  input: unknown,
): Promise<{ requestId: string; status: string; updatedAt: string }> {
  if (operator.simulation) {
    throw new ProtocolWorkflowError(
      "A análise de solicitações está desabilitada na sessão de simulação.",
      403,
    );
  }
  if (
    !operator.permissionCodes.includes("documento.emitir") &&
    !operator.permissionCodes.includes("protocolo.gerenciar")
  ) {
    throw new ProtocolWorkflowError(
      "É necessária a permissão documento.emitir ou protocolo.gerenciar.",
      403,
    );
  }
  if (!isRecord(input)) {
    throw new ProtocolWorkflowError("Dados da decisão inválidos.", 400);
  }

  const expectedUpdatedAt = expectedVersion(input.expectedUpdatedAt);
  const requestId = uuid(input.requestId);
  const decision = typeof input.decision === "string" ? input.decision.trim() : "";
  if (!["em_analise", "deferida", "indeferida", "cancelada"].includes(decision)) {
    throw new ProtocolWorkflowError("Decisão de solicitação inválida.", 400);
  }
  const reason = requiredText(input.reason, 3, 500);

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const protocol = await lockProtocol(
        client,
        operator,
        protocolNumber,
        expectedUpdatedAt,
      );
      const reqRes = await client.query<{ id: string; status: string }>(
        `SELECT id::text, situacao AS status
         FROM dc.solicitacao_laudo
         WHERE id = $1 AND protocolo_id = $2
         FOR UPDATE`,
        [requestId, protocol.id],
      );
      const current = reqRes.rows[0];
      if (!current) {
        throw new ProtocolWorkflowError(
          "Solicitação de laudo não encontrada neste protocolo.",
          404,
        );
      }
      if (["atendida", "indeferida", "cancelada"].includes(current.status)) {
        throw new ProtocolWorkflowError(
          "Esta solicitação já foi finalizada e não pode ser alterada.",
          409,
        );
      }

      await client.query(
        `UPDATE dc.solicitacao_laudo
         SET situacao = $2, justificativa_decisao = $3
         WHERE id = $1`,
        [requestId, decision, reason],
      );
      const updatedAt = await touchProtocol(client, protocol.id);

      return {
        requestId,
        status: decision,
        updatedAt: updatedAt.toISOString(),
      };
    },
  );
}

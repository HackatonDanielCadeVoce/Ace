import "server-only";

import type { Operator } from "@/lib/operator-auth";
import { withReadOnlyTransaction } from "@/lib/db-transaction";
import type { ProtocolOperationsData } from "@/lib/protocol-operations-contracts";

interface ProtocolScopeRow {
  id: string;
  status: string;
  responsible_id: string | null;
  updated_at: Date;
}

const scopeSql = `(
  $4::boolean
  OR EXISTS (
    SELECT 1 FROM dc.usuario_interno responsible
    WHERE responsible.id = protocol.responsavel_id
      AND responsible.orgao_id = $2
      AND responsible.ativo
  )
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
)`;

function iso(value: Date | null): string | null {
  return value?.toISOString() ?? null;
}

export async function getProtocolOperations(
  operator: Operator,
  protocolNumber: string,
): Promise<ProtocolOperationsData | null> {
  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const protocolResult = await client.query<ProtocolScopeRow>(
      `SELECT protocol.id, protocol.situacao AS status,
              protocol.responsavel_id::text AS responsible_id,
              protocol.atualizado_em AS updated_at
       FROM dc.protocolo protocol
       JOIN dc.ocorrencia occurrence ON occurrence.id = protocol.ocorrencia_id
       WHERE protocol.numero = $1
         AND occurrence.classificacao = 'individual'
         AND ${scopeSql}
       LIMIT 1`,
      [
        protocolNumber,
        operator.organizationId,
        operator.id,
        operator.permissionCodes.includes("ambito.transversal"),
      ],
    );
    const protocol = protocolResult.rows[0];
    if (!protocol) return null;

    const [taskResult, forwardResult, inspectionResult, requestResult] =
      await Promise.all([
        client.query<{
          id: string;
          status: string;
          updated_at: Date;
          due_at: Date | null;
          assignee: string | null;
        }>(
          `SELECT task.id, task.situacao AS status,
                  task.atualizado_em AS updated_at, task.prazo AS due_at,
                  COALESCE(user_internal.nome_exibicao, team.nome) AS assignee
           FROM dc.tarefa_atendimento task
           LEFT JOIN dc.usuario_interno user_internal
             ON user_internal.id = task.responsavel_id
           LEFT JOIN dc.equipe team ON team.id = task.equipe_id
           WHERE task.protocolo_id = $1
           ORDER BY task.criado_em, task.id`,
          [protocol.id],
        ),
        client.query<{
          id: string;
          status: string;
          updated_at: Date;
          due_at: Date | null;
          organization: string;
        }>(
          `SELECT forwarding.id, forwarding.situacao AS status,
                  forwarding.atualizado_em AS updated_at, forwarding.prazo AS due_at,
                  COALESCE(NULLIF(organization.sigla, ''), organization.nome) AS organization
           FROM dc.encaminhamento forwarding
           JOIN dc.orgao organization ON organization.id = forwarding.orgao_id
           WHERE forwarding.protocolo_id = $1
           ORDER BY forwarding.enviado_em, forwarding.id`,
          [protocol.id],
        ),
        client.query<{
          id: string;
          status: string;
          updated_at: Date;
          scheduled_at: Date | null;
          performed_at: Date | null;
          team: string | null;
        }>(
          `SELECT inspection.id, inspection.situacao AS status,
                  inspection.atualizado_em AS updated_at,
                  inspection.agendada_em AS scheduled_at,
                  inspection.realizada_em AS performed_at,
                  team.nome AS team
           FROM dc.vistoria inspection
           LEFT JOIN dc.equipe team ON team.id = inspection.equipe_id
           WHERE inspection.protocolo_id = $1
           ORDER BY inspection.criado_em, inspection.id`,
          [protocol.id],
        ),
        client.query<{
          id: string;
          status: string;
          property_id: string;
          purpose: string;
          decision_reason: string | null;
          updated_at: Date;
        }>(
          `SELECT id, situacao AS status, imovel_id AS property_id,
                  finalidade AS purpose,
                  justificativa_decisao AS decision_reason,
                  atualizado_em AS updated_at
           FROM dc.solicitacao_laudo
           WHERE protocolo_id = $1
           ORDER BY solicitada_em, id`,
          [protocol.id],
        ),
      ]);

    const [documentResult, fileResult, userResult, teamResult, organizationResult, propertyResult] =
      await Promise.all([
        client.query<{
          id: string;
          number: string;
          version: number;
          issued_at: Date;
          updated_at: Date;
          inspection_id: string | null;
          file_id: string;
        }>(
          `SELECT id, numero AS number, versao AS version,
                  emitido_em AS issued_at, vistoria_id AS inspection_id,
                  atualizado_em AS updated_at,
                  arquivo_id AS file_id
           FROM dc.documento_emitido
           WHERE protocolo_id = $1 AND tipo = 'laudo'
           ORDER BY numero, versao DESC`,
          [protocol.id],
        ),
        client.query<{
          id: string;
          name: string;
          status: string;
          received_at: Date;
          inspection_id: string;
        }>(
          `SELECT file.id, file.nome_original AS name,
                  file.situacao AS status, file.recebido_em AS received_at,
                  inspection.id AS inspection_id
           FROM dc.arquivo file
           JOIN dc.vistoria_arquivo inspection_file
             ON inspection_file.arquivo_id = file.id
           JOIN dc.vistoria inspection
             ON inspection.id = inspection_file.vistoria_id
           WHERE inspection.protocolo_id = $1
           ORDER BY file.recebido_em, file.id`,
          [protocol.id],
        ),
        client.query<{ id: string; name: string }>(
          `SELECT id, nome_exibicao AS name FROM dc.usuario_interno
           WHERE orgao_id = $1 AND ativo ORDER BY nome_exibicao`,
          [operator.organizationId],
        ),
        client.query<{ id: string; name: string }>(
          `SELECT id, nome AS name FROM dc.equipe
           WHERE orgao_id = $1 AND ativo ORDER BY nome`,
          [operator.organizationId],
        ),
        client.query<{ id: string; name: string }>(
          `SELECT id, COALESCE(NULLIF(sigla, ''), nome) AS name
           FROM dc.orgao WHERE ativo AND id <> $1 ORDER BY name`,
          [operator.organizationId],
        ),
        client.query<{ id: string; neighborhood: string | null }>(
          `SELECT DISTINCT property.id, location.bairro AS neighborhood
           FROM dc.protocolo protocol
           JOIN dc.ocorrencia occurrence ON occurrence.id = protocol.ocorrencia_id
           JOIN dc.imovel property ON property.id = occurrence.imovel_id
           JOIN dc.local location ON location.id = property.local_id
           WHERE protocol.id = $1
           UNION
           SELECT DISTINCT property.id, location.bairro AS neighborhood
           FROM dc.protocolo protocol
           JOIN dc.ocorrencia occurrence ON occurrence.id = protocol.ocorrencia_id
           JOIN dc.dano damage ON damage.ocorrencia_id = occurrence.id
           JOIN dc.imovel property ON property.id = damage.imovel_id
           JOIN dc.local location ON location.id = property.local_id
           WHERE protocol.id = $1
           ORDER BY neighborhood, id`,
          [protocol.id],
        ),
      ]);

    return {
      status: protocol.status,
      responsibleId: protocol.responsible_id,
      updatedAt: protocol.updated_at.toISOString(),
      tasks: taskResult.rows.map((row) => ({
        id: row.id,
        status: row.status,
        updatedAt: row.updated_at.toISOString(),
        dueAt: iso(row.due_at),
        assignee: row.assignee,
      })),
      forwards: forwardResult.rows.map((row) => ({
        id: row.id,
        status: row.status,
        updatedAt: row.updated_at.toISOString(),
        dueAt: iso(row.due_at),
        organization: row.organization,
      })),
      inspections: inspectionResult.rows.map((row) => ({
        id: row.id,
        status: row.status,
        updatedAt: row.updated_at.toISOString(),
        scheduledAt: iso(row.scheduled_at),
        performedAt: iso(row.performed_at),
        team: row.team,
      })),
      requests: requestResult.rows.map((row) => ({
        id: row.id,
        status: row.status,
        propertyId: row.property_id,
        purpose: row.purpose,
        decisionReason: row.decision_reason,
        updatedAt: row.updated_at.toISOString(),
      })),
      documents: documentResult.rows.map((row) => ({
        id: row.id,
        number: row.number,
        version: row.version,
        issuedAt: row.issued_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
        inspectionId: row.inspection_id,
        fileId: row.file_id,
      })),
      files: fileResult.rows.map((row) => ({
        id: row.id,
        name: row.name,
        status: row.status,
        receivedAt: row.received_at.toISOString(),
        inspectionId: row.inspection_id,
      })),
      options: {
        users: userResult.rows,
        teams: teamResult.rows,
        organizations: organizationResult.rows,
        properties: propertyResult.rows.map((row) => ({
          id: row.id,
          neighborhood: row.neighborhood ?? "Bairro não informado",
        })),
      },
    };
  });
}

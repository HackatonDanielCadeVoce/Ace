import "server-only";
import { listDemoProtocols, getDemoProtocolDetail } from "./protocol-demo";

import {
  canReadProtocols,
  type Operator,
} from "@/lib/operator-auth";
import { withReadOnlyTransaction } from "@/lib/db-transaction";
import {
  protocolFilterIds,
  type ProtocolDetail,
  type ProtocolListData,
  type ProtocolListItem,
  type ProtocolListQuery,
} from "@/lib/protocol-contracts";

export {
  protocolFilterIds,
  type ProtocolDetail,
  type ProtocolFilter,
  type ProtocolListData,
  type ProtocolListItem,
  type ProtocolListQuery,
  type ProtocolSort,
} from "@/lib/protocol-contracts";

interface ProtocolCountsRow {
  all_count: number;
  collapse_count: number;
  fire_count: number;
  housing_count: number;
  other_count: number;
  tree_count: number;
}

interface ProtocolTotalRow {
  total: number;
}

interface ProtocolListRow {
  agencies: string | null;
  deadline: Date | null;
  neighborhood: string | null;
  number: string;
  origin: string | null;
  received_at: Date;
  status: string;
  type_code: string;
  type_name: string;
}

interface ProtocolDetailRow extends ProtocolListRow {
  id: string;
  opened_at: Date;
  purpose: string | null;
  description: string | null;
  street: string | null;
  street_number: string | null;
  requester_name: string | null;
  requester_cpf: string | null;
  requester_phone: string | null;
}

interface ProtocolAgencyRow {
  id: string;
  name: string;
  status: string;
}

interface ProtocolTimelineRow {
  occurred_at: Date;
  event_id: string;
  event_type: "status" | "document";
  status_new: string | null;
  status_old: string | null;
}

const pageSize = 20;

const protocolCtes = `
WITH scoped AS MATERIALIZED (
  SELECT
    p.id,
    p.numero AS number,
    p.ocorrencia_id,
    p.finalidade AS purpose,
    p.aberto_em AS opened_at,
    p.responsavel_id,
    p.situacao AS protocol_status,
    o.recebido_em AS received_at,
    o.descricao AS description,
    o.registro_origem_id,
    tipo.codigo AS type_code,
    tipo.nome AS type_name,
    loc.logradouro AS street,
    loc.numero AS street_number,
    loc.bairro AS neighborhood
  FROM dc.protocolo p
  JOIN dc.ocorrencia o ON o.id = p.ocorrencia_id
  JOIN dc.tipo_ocorrencia tipo ON tipo.id = o.tipo_ocorrencia_id
  JOIN dc.local loc ON loc.id = o.local_id
  WHERE
    o.classificacao = 'individual'
    AND (
      $3::boolean
      OR EXISTS (
        SELECT 1
        FROM dc.usuario_interno responsavel
        WHERE responsavel.id = p.responsavel_id
          AND responsavel.orgao_id = $2
          AND responsavel.ativo
      )
      OR EXISTS (
        SELECT 1
        FROM dc.encaminhamento encaminhamento
        WHERE encaminhamento.protocolo_id = p.id
          AND encaminhamento.orgao_id = $2
      )
      OR EXISTS (
        SELECT 1
        FROM dc.tarefa_atendimento tarefa
        LEFT JOIN dc.equipe equipe ON equipe.id = tarefa.equipe_id
        WHERE tarefa.protocolo_id = p.id
          AND (
            tarefa.responsavel_id = $1
            OR (equipe.orgao_id = $2 AND equipe.ativo)
          )
        )
    )
),
enriched AS (
  SELECT
    scoped.*,
    EXISTS (
      SELECT 1
      FROM dc.solicitacao_laudo solicitacao
      WHERE solicitacao.protocolo_id = scoped.id
    ) AS has_laudo_request,
    (
      SELECT string_agg(
        DISTINCT COALESCE(NULLIF(orgao.sigla, ''), orgao.nome),
        ', ' ORDER BY COALESCE(NULLIF(orgao.sigla, ''), orgao.nome)
      )
      FROM dc.encaminhamento encaminhamento
      JOIN dc.orgao orgao ON orgao.id = encaminhamento.orgao_id
      WHERE encaminhamento.protocolo_id = scoped.id
    ) AS agencies,
    (
      SELECT sistema.nome
      FROM dc.registro_importado registro
      JOIN dc.registro_externo externo ON externo.id = registro.registro_externo_id
      JOIN dc.sistema_origem sistema ON sistema.id = externo.sistema_origem_id
      WHERE registro.id = scoped.registro_origem_id
      LIMIT 1
    ) AS origin,
    (
      SELECT MIN(prazos.prazo)
      FROM (
        SELECT tarefa.prazo
        FROM dc.tarefa_atendimento tarefa
        WHERE tarefa.protocolo_id = scoped.id
          AND tarefa.situacao IN ('pendente', 'em_execucao')
          AND tarefa.prazo > CURRENT_TIMESTAMP
        UNION ALL
        SELECT encaminhamento.prazo
        FROM dc.encaminhamento encaminhamento
        WHERE encaminhamento.protocolo_id = scoped.id
          AND encaminhamento.situacao IN ('enviado', 'recebido', 'em_execucao')
          AND encaminhamento.prazo > CURRENT_TIMESTAMP
        UNION ALL
        SELECT vistoria.agendada_em
        FROM dc.vistoria vistoria
        WHERE vistoria.protocolo_id = scoped.id
          AND vistoria.situacao = 'agendada'
          AND vistoria.agendada_em > CURRENT_TIMESTAMP
      ) prazos
    ) AS deadline,
    CASE
      WHEN scoped.protocol_status = 'encerrado' THEN 'Encerrado'
      WHEN scoped.protocol_status = 'cancelado' THEN 'Cancelado'
      WHEN EXISTS (
        SELECT 1
        FROM dc.encaminhamento encaminhamento
        WHERE encaminhamento.protocolo_id = scoped.id
          AND encaminhamento.situacao IN ('enviado', 'recebido', 'em_execucao')
      ) THEN 'Aguarda órgão'
      WHEN EXISTS (
        SELECT 1
        FROM dc.vistoria vistoria
        WHERE vistoria.protocolo_id = scoped.id
          AND vistoria.situacao = 'agendada'
          AND (vistoria.agendada_em AT TIME ZONE 'America/Sao_Paulo')::date =
              (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date
      ) THEN 'Vistoria hoje'
      WHEN EXISTS (
        SELECT 1
        FROM dc.vistoria vistoria
        WHERE vistoria.protocolo_id = scoped.id
          AND vistoria.situacao = 'agendada'
      ) THEN 'Vistoria agendada'
      WHEN EXISTS (
        SELECT 1
        FROM dc.documento_emitido documento
        WHERE documento.protocolo_id = scoped.id
          AND documento.tipo = 'laudo'
      ) THEN 'Laudo emitido'
      ELSE CASE scoped.protocol_status
        WHEN 'aberto' THEN 'Aberto'
        WHEN 'em_analise' THEN 'Em análise'
        WHEN 'em_execucao' THEN 'Em andamento'
        WHEN 'suspenso' THEN 'Suspenso'
        ELSE 'Situação não mapeada'
      END
    END AS status
  FROM scoped
)
`;

const filterCondition = `(
  $4::text = 'all'
  OR ($4::text = 'collapse' AND type_code = 'risco_desabamento')
  OR ($4::text = 'housing' AND (type_code = 'moradia_irregular' OR has_laudo_request))
  OR ($4::text = 'tree' AND type_code IN ('arvore_em_risco', 'queda_arvore'))
  OR ($4::text = 'fire' AND type_code = 'incendio')
  OR ($4::text = 'other' AND type_code = 'outro')
)`;

function formatDate(value: Date | null): string | null {
  if (!value) return null;

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(value);
}

function formatDateTime(value: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(value);
}

function statusVariant(
  status: string,
): ProtocolListItem["statusVariant"] {
  if (status === "Laudo emitido" || status === "Encerrado") return "success";
  if (status === "Vistoria hoje") return "warning";
  if (status === "Aguarda órgão" || status === "Suspenso") return "attention";
  if (status === "Cancelado") return "neutral";
  return "info";
}

function protocolStatusLabel(status: string | null): string | null {
  if (!status) return null;

  const labels: Record<string, string> = {
    aberto: "Aberto",
    em_analise: "Em análise",
    em_execucao: "Em execução",
    suspenso: "Suspenso",
    encerrado: "Encerrado",
    cancelado: "Cancelado",
  };

  return labels[status] ?? "Situação atualizada";
}

function protocolIcon(
  typeCode: string,
): ProtocolListItem["icon"] {
  if (typeCode === "arvore_em_risco" || typeCode === "queda_arvore") return "tree";
  if (typeCode === "incendio") return "fire";
  if (typeCode === "risco_desabamento" || typeCode === "moradia_irregular") {
    return "house";
  }
  return "file";
}

function normalizePage(value: unknown): number {
  if (typeof value !== "string" || !/^[1-9]\d{0,4}$/.test(value)) return 1;
  return Math.min(Number(value), 10_000);
}

export function parseProtocolListQuery(
  values: Record<string, string | string[] | undefined>,
): ProtocolListQuery {
  const filterValue = Array.isArray(values.filter) ? values.filter[0] : values.filter;
  const sortValue = Array.isArray(values.sort) ? values.sort[0] : values.sort;
  const pageValue = Array.isArray(values.page) ? values.page[0] : values.page;

  return {
    filter: protocolFilterIds.find((filter) => filter === filterValue) ?? "all",
    sort:
      sortValue === "recent" || sortValue === "neighborhood"
        ? sortValue
        : "deadline",
    page: normalizePage(pageValue),
  };
}

function assertCanRead(operator: Operator): void {
  if (!canReadProtocols(operator)) {
    throw new Error("O operador não possui permissão para consultar protocolos.");
  }
}

export async function listProtocols(
  operator: Operator,
  query: ProtocolListQuery,
): Promise<ProtocolListData> {
  assertCanRead(operator);
  if (operator.simulation) return listDemoProtocols(query);

  if (operator.simulation) {
    return {
      counts: {
        all: 0,
        collapse: 0,
        housing: 0,
        tree: 0,
        fire: 0,
        other: 0,
      },
      items: [],
      page: 1,
      pageSize,
      total: 0,
      totalPages: 1,
    };
  }

  return withReadOnlyTransaction(
    { userId: operator.id },
    async (client) => {
      const baseParams = [
        operator.id,
        operator.organizationId,
        operator.permissionCodes.includes("ambito.transversal"),
      ];

      const countResult = await client.query<ProtocolCountsRow>(
        `${protocolCtes}
         SELECT
           count(*)::int AS all_count,
           count(*) FILTER (WHERE type_code = 'risco_desabamento')::int AS collapse_count,
           count(*) FILTER (
             WHERE type_code = 'moradia_irregular' OR has_laudo_request
           )::int AS housing_count,
           count(*) FILTER (
             WHERE type_code IN ('arvore_em_risco', 'queda_arvore')
           )::int AS tree_count,
           count(*) FILTER (WHERE type_code = 'incendio')::int AS fire_count,
           count(*) FILTER (WHERE type_code = 'outro')::int AS other_count
         FROM enriched`,
        baseParams,
      );

      const totalResult = await client.query<ProtocolTotalRow>(
        `${protocolCtes}
         SELECT count(*)::int AS total
         FROM enriched
         WHERE ${filterCondition}`,
        [...baseParams, query.filter],
      );

      const total = totalResult.rows[0]?.total ?? 0;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const page = Math.min(query.page, totalPages);
      const offset = (page - 1) * pageSize;
      const rowsResult = await client.query<ProtocolListRow>(
        `${protocolCtes}
         SELECT number, type_code, type_name, neighborhood, origin, agencies,
                status, deadline, received_at
         FROM enriched
         WHERE ${filterCondition}
         ORDER BY
           CASE WHEN $5::text = 'deadline' THEN deadline END ASC NULLS LAST,
           CASE WHEN $5::text = 'recent' THEN received_at END DESC,
           CASE WHEN $5::text = 'neighborhood'
             THEN lower(COALESCE(neighborhood, '')) END ASC,
           received_at DESC,
           number ASC
         LIMIT $6 OFFSET $7`,
        [...baseParams, query.filter, query.sort, pageSize, offset],
      );

      const countsRow = countResult.rows[0];
      const now = Date.now();

      return {
        counts: {
          all: countsRow?.all_count ?? 0,
          collapse: countsRow?.collapse_count ?? 0,
          housing: countsRow?.housing_count ?? 0,
          tree: countsRow?.tree_count ?? 0,
          fire: countsRow?.fire_count ?? 0,
          other: countsRow?.other_count ?? 0,
        },
        items: rowsResult.rows.map((row) => ({
          agencies: row.agencies ?? "Sem encaminhamentos",
          deadline: row.deadline?.toISOString() ?? null,
          deadlineUrgent:
            row.deadline !== null &&
            row.deadline.getTime() <= now + 24 * 60 * 60 * 1000,
          id: row.number,
          icon: protocolIcon(row.type_code),
          neighborhood: row.neighborhood ?? "Bairro não informado",
          origin: row.origin ?? "Não informado",
          receivedAt: row.received_at.toISOString(),
          status: row.status,
          statusVariant: statusVariant(row.status),
          type: row.type_name,
        })),
        page,
        pageSize,
        total,
        totalPages,
      };
    },
  );
}

export async function getProtocolDetail(
  operator: Operator,
  number: string,
): Promise<ProtocolDetail | null> {
  assertCanRead(operator);
  if (operator.simulation) return getDemoProtocolDetail(number);

  if (operator.simulation) return null;

  return withReadOnlyTransaction(
    { userId: operator.id },
    async (client) => {
      const scopeParams = [
        operator.id,
        operator.organizationId,
        operator.permissionCodes.includes("ambito.transversal"),
      ];
      const protocolResult = await client.query<ProtocolDetailRow>(
        `${protocolCtes}
         SELECT
           id, number, opened_at, purpose, description,
           street, street_number, type_code, type_name,
           neighborhood, origin, agencies, status, deadline, received_at,
           (
             SELECT pe.nome
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = enriched.ocorrencia_id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS requester_name,
           (
             SELECT pe.cpf
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = enriched.ocorrencia_id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS requester_cpf,
           (
             SELECT pe.telefone
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = enriched.ocorrencia_id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS requester_phone
         FROM enriched
         WHERE number = $4
         LIMIT 1`,
        [...scopeParams, number],
      );
      const protocol = protocolResult.rows[0];

      if (!protocol) return null;

      const [agenciesResult, timelineResult, documentsResult] = await Promise.all([
        client.query<ProtocolAgencyRow>(
          `SELECT
             orgao.id,
             COALESCE(NULLIF(orgao.sigla, ''), orgao.nome) AS name,
             CASE
               WHEN bool_or(encaminhamento.situacao IN ('enviado', 'recebido', 'em_execucao'))
                 THEN 'Aguarda retorno'
               WHEN bool_or(encaminhamento.situacao = 'concluido')
                 THEN 'Concluído'
               ELSE 'Cancelado'
             END AS status
           FROM dc.encaminhamento encaminhamento
           JOIN dc.orgao orgao ON orgao.id = encaminhamento.orgao_id
           WHERE encaminhamento.protocolo_id = $1
           GROUP BY orgao.id, orgao.sigla, orgao.nome
           ORDER BY name`,
          [protocol.id],
        ),
        client.query<ProtocolTimelineRow>(
          `SELECT
             historico.id AS event_id,
             'status'::text AS event_type,
             historico.ocorrido_em AS occurred_at,
             historico.situacao_anterior AS status_old,
             historico.situacao_nova AS status_new
           FROM dc.historico_protocolo historico
           WHERE historico.protocolo_id = $1
             AND historico.autor_id IS NOT NULL
           UNION ALL
           SELECT
             documento.id AS event_id,
             'document'::text AS event_type,
             documento.emitido_em AS occurred_at,
             NULL::text AS status_old,
             NULL::text AS status_new
           FROM dc.documento_emitido documento
           WHERE documento.protocolo_id = $1
             AND documento.tipo = 'laudo'
           ORDER BY occurred_at, event_id`,
          [protocol.id],
        ),
        client.query<{
          id: string;
          number: string;
          version: number;
          issued_at: Date;
          file_id: string;
          file_name: string;
        }>(
          `SELECT
             d.id::text,
             d.numero AS number,
             d.versao AS version,
             d.emitido_em AS issued_at,
             d.arquivo_id::text AS file_id,
             a.nome_original AS file_name
           FROM dc.documento_emitido d
           JOIN dc.arquivo a ON a.id = d.arquivo_id
           WHERE d.protocolo_id = $1 AND d.tipo = 'laudo'
           ORDER BY d.numero, d.versao DESC`,
          [protocol.id],
        ),
      ]);

      const timeline = timelineResult.rows.map((event) => {
        const title =
          event.event_type === "document"
            ? "Laudo emitido"
            : `${event.status_old ? `${protocolStatusLabel(event.status_old)} → ` : ""}${protocolStatusLabel(event.status_new) ?? "Situação atualizada"}`;

        return {
          author: event.event_type === "document" ? "Emissor interno" : "Operador interno",
          detail: `${formatDateTime(event.occurred_at)} · Registro auditado`,
          id: event.event_id,
          state: "completed" as const,
          title,
        };
      });

      const maskedCpf = protocol.requester_cpf
        ? (() => {
            const digits = protocol.requester_cpf.replace(/\D/g, "");
            return digits.length === 11
              ? `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`
              : "CPF protegido (LGPD)";
          })()
        : null;
      const maskedPhone = protocol.requester_phone
        ? (() => {
            const digits = protocol.requester_phone.replace(/\D/g, "");
            return digits.length >= 10
              ? `(${digits.slice(0, 2)}) *****-${digits.slice(-4)}`
              : "Telefone protegido (LGPD)";
          })()
        : null;
      const requester = protocol.requester_name
        ? [protocol.requester_name, maskedCpf, maskedPhone]
            .filter(Boolean)
            .join(" · ")
        : null;
      const address =
        [
          [protocol.street, protocol.street_number].filter(Boolean).join(", "),
          protocol.neighborhood,
        ]
          .filter(Boolean)
          .join(" · ") || null;

      return {
        address,
        agencies: agenciesResult.rows.map(({ id, name, status }) => ({ id, name, status })),
        deadline: formatDate(protocol.deadline),
        description: protocol.description,
        documents: documentsResult.rows.map((doc) => ({
          id: doc.id,
          number: doc.number,
          version: doc.version,
          issuedAt: formatDateTime(doc.issued_at),
          fileId: doc.file_id,
          fileName: doc.file_name,
        })),
        id: protocol.number,
        neighborhood: protocol.neighborhood ?? "Bairro não informado",
        openedAt: formatDateTime(protocol.opened_at),
        origin: protocol.origin ?? "Não informado",
        purpose: protocol.purpose,
        requester,
        status: protocol.status,
        statusVariant: statusVariant(protocol.status),
        timeline,
        type: protocol.type_name,
      };
    },
  );
}

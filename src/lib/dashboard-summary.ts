import "server-only";

import type { DashboardIconName } from "@/components/dashboard/icon";
import type { SummaryMetric } from "@/components/dashboard/summary-metrics";
import { dashboardDemo } from "@/data/dashboard-demo";
import { withReadOnlyTransaction } from "@/lib/db-transaction";
import { canAccessArea, type Operator } from "@/lib/operator-auth";

export type DashboardBadgeVariant =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "attention"
  | "neutral";

export interface DashboardAlertSummary {
  title: string;
  area: string;
  validUntil: string;
  severityLabel: string;
  icon: DashboardIconName;
}

export interface DashboardRecoveryMetric {
  label: string;
  value: number;
  total: number;
  formatted: string;
}

export interface DashboardRecoverySummary {
  title: string;
  metrics: readonly DashboardRecoveryMetric[];
}

export interface DashboardProtocolItem {
  icon: DashboardIconName;
  title: string;
  reference: string;
  details: string;
  status: string;
  tone: DashboardBadgeVariant;
}

export interface DashboardReportItem {
  id: string;
  time: string;
  type: string;
  description: string;
  icon: DashboardIconName;
  neighborhood: string;
  people: number;
  vulnerabilities: readonly string[];
  cadUnico: string;
  status: string;
  statusTone: DashboardBadgeVariant;
}

export interface DashboardSummaryDto {
  simulated: boolean;
  databaseConfigured: boolean;
  metrics: readonly SummaryMetric[];
  activeAlert: DashboardAlertSummary | null;
  recovery: DashboardRecoverySummary;
  totalOpenProtocols: number;
  protocols: readonly DashboardProtocolItem[];
  reports: readonly DashboardReportItem[];
}

function formatHourPtBr(date: Date): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hh = parts.find((p) => p.type === "hour")?.value ?? "00";
  const mm = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hh}h${mm}`;
}

function formatDateHourPtBr(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(", ", " às ");
}

function iconForOccurrenceType(code: string): DashboardIconName {
  switch (code) {
    case "risco_desabamento":
    case "moradia_irregular":
      return "house";
    case "arvore_em_risco":
    case "queda_arvore":
      return "tree";
    case "incendio":
      return "fire";
    case "vendaval":
    case "ciclone":
    case "tempestade":
    case "granizo":
      return "wind";
    case "enchente":
    case "inundacao":
      return "cloud-rain";
    default:
      return "file";
  }
}

function mapSeverityInfo(severity: string): {
  label: string;
  icon: DashboardIconName;
} {
  switch (severity) {
    case "emergencia":
      return { label: "Alerta extremo", icon: "alert-extreme" };
    case "alerta":
      return { label: "Alerta severo", icon: "alert-severe" };
    case "atencao":
      return { label: "Atenção", icon: "alert-attention" };
    default:
      return { label: "Informativo", icon: "alert-info" };
  }
}

function mapProtocolStatus(
  status: string,
  deadline: Date | null,
): { label: string; tone: DashboardBadgeVariant } {
  if (deadline && deadline.getTime() < Date.now() + 24 * 60 * 60 * 1000) {
    return { label: "Prazo próximo", tone: "danger" };
  }
  switch (status) {
    case "em_andamento":
    case "em_triagem":
      return { label: "Em andamento", tone: "info" };
    case "encerrado":
      return { label: "Encerrado", tone: "success" };
    case "cancelado":
      return { label: "Cancelado", tone: "neutral" };
    default:
      return { label: "Aberto", tone: "attention" };
  }
}

function mapOccurrenceStatus(status: string): {
  label: string;
  tone: DashboardBadgeVariant;
} {
  switch (status) {
    case "em_triagem":
      return { label: "Em triagem", tone: "warning" };
    case "encaminhada":
    case "em_atendimento":
      return { label: "Em atendimento", tone: "info" };
    case "concluida":
      return { label: "Concluída", tone: "success" };
    case "cancelada":
      return { label: "Cancelada", tone: "neutral" };
    default:
      return { label: "Sem triagem", tone: "attention" };
  }
}

function buildSimulatedSummary(databaseConfigured: boolean): DashboardSummaryDto {
  return {
    simulated: true,
    databaseConfigured,
    metrics: dashboardDemo.metrics,
    activeAlert: {
      ...dashboardDemo.activeAlert,
      severityLabel: "Alerta severo (simulação)",
      icon: "alert-severe",
    },
    recovery: dashboardDemo.recovery,
    totalOpenProtocols: 38,
    protocols: dashboardDemo.protocols,
    reports: dashboardDemo.reports.map((report, index) => ({
      ...report,
      id: `demo-${index}-${report.time}`,
    })),
  };
}

export async function getDashboardSummary(
  operator: Operator,
): Promise<DashboardSummaryDto> {
  if (!canAccessArea(operator, "dashboard")) {
    throw new Error("Sem permissão para acessar o resumo do painel.");
  }

  const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());
  if (operator.simulation || !databaseConfigured) {
    return buildSimulatedSummary(databaseConfigured);
  }

  const transversal = operator.permissionCodes.includes("ambito.transversal");

  return withReadOnlyTransaction(
    { userId: operator.id },
    async (client): Promise<DashboardSummaryDto> => {
      const [
        countsRes,
        alertRes,
        recoveryRes,
        protocolsRes,
        reportsRes,
      ] = await Promise.all([
        client.query<{
          relatos_hoje: number;
          sem_triagem: number;
          familias_naturais: number;
          protocolos_individuais_abertos: number;
          entregas_em_andamento: number;
        }>(
          `SELECT
             (SELECT count(*)::int
              FROM dc.ocorrencia
              WHERE (recebido_em AT TIME ZONE 'America/Sao_Paulo')::date = (CURRENT_TIMESTAMP AT TIME ZONE 'America/Sao_Paulo')::date) AS relatos_hoje,
             (SELECT count(*)::int
              FROM dc.ocorrencia
              WHERE situacao = 'recebida') AS sem_triagem,
             (SELECT count(DISTINCT fo.familia_id)::int
              FROM dc.familia_ocorrencia fo
              JOIN dc.ocorrencia o ON o.id = fo.ocorrencia_id
              WHERE o.classificacao = 'natural') AS familias_naturais,
             (SELECT count(*)::int
              FROM dc.protocolo p
              JOIN dc.ocorrencia o ON o.id = p.ocorrencia_id
              WHERE o.classificacao = 'individual'
                AND p.situacao NOT IN ('encerrado', 'cancelado')
                AND (
                  $2::boolean
                  OR EXISTS (
                    SELECT 1 FROM dc.usuario_interno u
                    WHERE u.id = p.responsavel_id AND u.orgao_id = $1 AND u.ativo
                  )
                  OR EXISTS (
                    SELECT 1 FROM dc.encaminhamento e
                    WHERE e.protocolo_id = p.id AND e.orgao_id = $1
                  )
                  OR EXISTS (
                    SELECT 1 FROM dc.tarefa_atendimento t
                    LEFT JOIN dc.equipe eq ON eq.id = t.equipe_id
                    WHERE t.protocolo_id = p.id
                      AND (t.responsavel_id = $3 OR (eq.orgao_id = $1 AND eq.ativo))
                  )
                )) AS protocolos_individuais_abertos,
             (SELECT count(*)::int
              FROM dc.entrega
              WHERE situacao IN ('planejada', 'em_rota')) AS entregas_em_andamento`,
          [operator.organizationId, transversal, operator.id],
        ),
        client.query<{
          titulo: string;
          severidade: string;
          valido_ate: Date;
          areas: string[];
        }>(
          `SELECT
             a.titulo,
             a.severidade,
             a.valido_ate,
             coalesce(array_agg(DISTINCT ar.nome) FILTER (WHERE ar.nome IS NOT NULL), '{}') AS areas
           FROM publico.alertas a
           LEFT JOIN publico.alertas_areas aa ON aa.alerta_id = a.id
           LEFT JOIN publico.areas ar ON ar.id = aa.area_id
           GROUP BY a.id, a.titulo, a.severidade, a.valido_ate, a.emitido_em
           ORDER BY
             CASE a.severidade
               WHEN 'emergencia' THEN 4
               WHEN 'alerta' THEN 3
               WHEN 'atencao' THEN 2
               ELSE 1
             END DESC,
             a.emitido_em DESC
           LIMIT 1`,
        ),
        client.query<{
          entregas_total: number;
          entregas_realizadas: number;
          familias_atendidas: number;
          familias_total: number;
          materiais: Array<{
            nome: string;
            unidade: string;
            entregue: string;
            planejado: string;
          }>;
        }>(
          `SELECT
             (SELECT count(*)::int FROM dc.entrega WHERE situacao <> 'cancelada') AS entregas_total,
             (SELECT count(*)::int FROM dc.entrega WHERE situacao = 'realizada') AS entregas_realizadas,
             (SELECT count(DISTINCT e.familia_ocorrencia_id)::int FROM dc.entrega e WHERE e.situacao = 'realizada') AS familias_atendidas,
             (SELECT count(*)::int FROM dc.familia_ocorrencia) AS familias_total,
             coalesce(
               (
                 SELECT json_agg(row_to_json(m))
                 FROM (
                   SELECT
                     mat.nome,
                     mat.unidade,
                     coalesce(sum(ie.quantidade_entregue), 0)::text AS entregue,
                     coalesce(sum(ie.quantidade_planejada), 0)::text AS planejado
                   FROM dc.item_entrega ie
                   JOIN dc.entrega ent ON ent.id = ie.entrega_id AND ent.situacao <> 'cancelada'
                   JOIN dc.material mat ON mat.id = ie.material_id
                   GROUP BY mat.id, mat.nome, mat.unidade
                   ORDER BY sum(ie.quantidade_planejada) DESC
                   LIMIT 2
                 ) m
               ),
               '[]'::json
             ) AS materiais`,
        ),
        client.query<{
          numero: string;
          situacao: string;
          tipo_codigo: string;
          tipo_nome: string;
          bairro: string | null;
          orgaos: string | null;
          prazo: Date | null;
        }>(
          `SELECT
             p.numero,
             p.situacao,
             tipo.codigo AS tipo_codigo,
             tipo.nome AS tipo_nome,
             loc.bairro,
             (
               SELECT string_agg(DISTINCT COALESCE(NULLIF(o2.sigla, ''), o2.nome), ', ')
               FROM dc.encaminhamento e2
               JOIN dc.orgao o2 ON o2.id = e2.orgao_id
               WHERE e2.protocolo_id = p.id
             ) AS orgaos,
             (
               SELECT MIN(prazo)
               FROM (
                 SELECT e3.prazo FROM dc.encaminhamento e3
                 WHERE e3.protocolo_id = p.id AND e3.situacao IN ('enviado', 'recebido', 'em_execucao') AND e3.prazo IS NOT NULL
                 UNION ALL
                 SELECT t3.prazo FROM dc.tarefa_atendimento t3
                 WHERE t3.protocolo_id = p.id AND t3.situacao IN ('pendente', 'em_execucao') AND t3.prazo IS NOT NULL
               ) prazos
             ) AS prazo
           FROM dc.protocolo p
           JOIN dc.ocorrencia o ON o.id = p.ocorrencia_id
           JOIN dc.tipo_ocorrencia tipo ON tipo.id = o.tipo_ocorrencia_id
           JOIN dc.local loc ON loc.id = o.local_id
           WHERE o.classificacao = 'individual'
             AND p.situacao NOT IN ('encerrado', 'cancelado')
             AND (
               $2::boolean
               OR EXISTS (
                 SELECT 1 FROM dc.usuario_interno u
                 WHERE u.id = p.responsavel_id AND u.orgao_id = $1 AND u.ativo
               )
               OR EXISTS (
                 SELECT 1 FROM dc.encaminhamento e
                 WHERE e.protocolo_id = p.id AND e.orgao_id = $1
               )
               OR EXISTS (
                 SELECT 1 FROM dc.tarefa_atendimento t
                 LEFT JOIN dc.equipe eq ON eq.id = t.equipe_id
                 WHERE t.protocolo_id = p.id
                   AND (t.responsavel_id = $3 OR (eq.orgao_id = $1 AND eq.ativo))
               )
             )
           ORDER BY p.aberto_em DESC
           LIMIT 5`,
          [operator.organizationId, transversal, operator.id],
        ),
        client.query<{
          id: string;
          recebido_em: Date;
          classificacao: string;
          tipo_codigo: string;
          tipo_nome: string;
          bairro: string | null;
          situacao: string;
          moradores: number;
          vulnerabilidades: string[];
          cadunico_resultado: string | null;
        }>(
          `SELECT
             o.id::text,
             o.recebido_em,
             o.classificacao,
             tipo.codigo AS tipo_codigo,
             tipo.nome AS tipo_nome,
             loc.bairro,
             o.situacao,
             coalesce(
               (SELECT max(fo.moradores_declarados) FROM dc.familia_ocorrencia fo WHERE fo.ocorrencia_id = o.id),
               (SELECT count(*)::int FROM dc.pessoa_ocorrencia po WHERE po.ocorrencia_id = o.id),
               1
             ) AS moradores,
             coalesce(
               (
                 SELECT array_agg(DISTINCT cv.nome)
                 FROM dc.pessoa_ocorrencia po
                 JOIN dc.pessoa_vulnerabilidade pv ON pv.pessoa_id = po.pessoa_id AND pv.fim IS NULL
                 JOIN dc.condicao_vulnerabilidade cv ON cv.id = pv.condicao_id
                 WHERE po.ocorrencia_id = o.id
               ),
               '{}'
             ) AS vulnerabilidades,
             (
               SELECT c.resultado
               FROM dc.consulta_cad_unico c
               WHERE c.pessoa_id IN (SELECT po2.pessoa_id FROM dc.pessoa_ocorrencia po2 WHERE po2.ocorrencia_id = o.id)
                  OR c.familia_id IN (SELECT fo2.familia_id FROM dc.familia_ocorrencia fo2 WHERE fo2.ocorrencia_id = o.id)
               ORDER BY c.solicitada_em DESC
               LIMIT 1
             ) AS cadunico_resultado
           FROM dc.ocorrencia o
           JOIN dc.tipo_ocorrencia tipo ON tipo.id = o.tipo_ocorrencia_id
           JOIN dc.local loc ON loc.id = o.local_id
           WHERE (
             $2::boolean
             OR NOT EXISTS (SELECT 1 FROM dc.protocolo p WHERE p.ocorrencia_id = o.id)
             OR EXISTS (
               SELECT 1
               FROM dc.protocolo p
               WHERE p.ocorrencia_id = o.id
                 AND (
                   EXISTS (
                     SELECT 1 FROM dc.usuario_interno u
                     WHERE u.id = p.responsavel_id AND u.orgao_id = $1 AND u.ativo
                   )
                   OR EXISTS (
                     SELECT 1 FROM dc.encaminhamento e
                     WHERE e.protocolo_id = p.id AND e.orgao_id = $1
                   )
                 )
             )
           )
           ORDER BY o.recebido_em DESC
           LIMIT 6`,
          [operator.organizationId, transversal],
        ),
      ]);

      const counts = countsRes.rows[0] ?? {
        relatos_hoje: 0,
        sem_triagem: 0,
        familias_naturais: 0,
        protocolos_individuais_abertos: 0,
        entregas_em_andamento: 0,
      };

      const metrics: SummaryMetric[] = [
        {
          label: "Ocorrências hoje",
          value: counts.relatos_hoje,
          detail: `${counts.sem_triagem} aguardando triagem`,
          tone: counts.sem_triagem > 0 ? "danger" : "default",
        },
        {
          label: "Famílias · desastres naturais",
          value: counts.familias_naturais,
          detail: "Registradas no banco oficial",
          tone: "default",
        },
        {
          label: "Protocolos individuais abertos",
          value: counts.protocolos_individuais_abertos,
          detail: "Com acompanhamento multiórgãos",
          tone: counts.protocolos_individuais_abertos > 0 ? "danger" : "default",
        },
        {
          label: "Entregas em andamento",
          value: counts.entregas_em_andamento,
          detail: "Planejadas ou em rota",
          tone: "default",
        },
      ];

      const rawAlert = alertRes.rows[0];
      const activeAlert: DashboardAlertSummary | null = rawAlert
        ? (() => {
            const sev = mapSeverityInfo(rawAlert.severidade);
            return {
              title: rawAlert.titulo,
              area:
                rawAlert.areas.length > 0
                  ? rawAlert.areas.join(", ")
                  : "Pelotas",
              validUntil: `até ${formatDateHourPtBr(rawAlert.valido_ate)}`,
              severityLabel: sev.label,
              icon: sev.icon,
            };
          })()
        : null;

      const rec = recoveryRes.rows[0];
      const recoveryMetrics: DashboardRecoveryMetric[] = [
        {
          label: "Famílias atendidas",
          value: rec?.familias_atendidas ?? 0,
          total: Math.max(1, rec?.familias_total ?? 0),
          formatted: `${rec?.familias_atendidas ?? 0} de ${rec?.familias_total ?? 0}`,
        },
        ...(rec?.materiais ?? []).map((mat) => {
          const val = Math.round(Number(mat.entregue) || 0);
          const tot = Math.max(1, Math.round(Number(mat.planejado) || 0));
          return {
            label: `${mat.nome} (${mat.unidade})`,
            value: val,
            total: tot,
            formatted: `${val.toLocaleString("pt-BR")} de ${Math.round(Number(mat.planejado) || 0).toLocaleString("pt-BR")}`,
          };
        }),
      ];

      const protocols: DashboardProtocolItem[] = protocolsRes.rows.map(
        (row) => {
          const st = mapProtocolStatus(row.situacao, row.prazo);
          return {
            icon: iconForOccurrenceType(row.tipo_codigo),
            title: row.tipo_nome,
            reference: row.numero,
            details: [row.bairro ?? "Pelotas", row.orgaos]
              .filter(Boolean)
              .join(" · "),
            status: st.label,
            tone: st.tone,
          };
        },
      );

      const reports: DashboardReportItem[] = reportsRes.rows.map((row) => {
        const st = mapOccurrenceStatus(row.situacao);
        const cadUnico =
          row.cadunico_resultado === "localizado"
            ? "Inscrita"
            : row.cadunico_resultado === "nao_localizado"
              ? "Não inscrita"
              : "Não consultado";
        return {
          id: row.id,
          time: formatHourPtBr(row.recebido_em),
          type: row.classificacao === "natural" ? "Natural" : "Individual",
          description: row.tipo_nome,
          icon: iconForOccurrenceType(row.tipo_codigo),
          neighborhood: row.bairro ?? "Pelotas",
          people: Math.max(1, row.moradores),
          vulnerabilities: row.vulnerabilidades,
          cadUnico,
          status: st.label,
          statusTone: st.tone,
        };
      });

      return {
        simulated: false,
        databaseConfigured: true,
        metrics,
        activeAlert,
        recovery: {
          title: "Entregas e recuperação pós-evento",
          metrics: recoveryMetrics,
        },
        totalOpenProtocols: counts.protocolos_individuais_abertos,
        protocols,
        reports,
      };
    },
  );
}

import "server-only";

import { createHash, randomBytes } from "node:crypto";

import {
  type ReportFilter,
  type WhatsAppReport,
  whatsappReportsDemo,
} from "@/data/whatsapp-reports-demo";
import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";
import type { Operator } from "@/lib/operator-auth";
import { allocateNextProtocolNumber } from "@/lib/protocol-sequence";

export class WhatsAppIngestionError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "WhatsAppIngestionError";
  }
}

export interface WhatsAppReportListDto {
  simulated: boolean;
  databaseConfigured: boolean;
  reports: WhatsAppReport[];
  counts: Record<ReportFilter, number>;
}

export interface EntradaRelatoChatbot {
  chaveExterna: string;
  versaoOrigem?: string;
  classificacao: "natural" | "individual";
  tipoCodigo: string;
  nome: string;
  cpf?: string;
  telefone?: string;
  logradouro?: string;
  bairro: string;
  municipio?: string;
  uf?: string;
  lat?: number;
  lng?: number;
  moradores?: number;
  vulnerabilidades?: string[];
  descricao: string;
  prioridade?: "nao_avaliada" | "baixa" | "media" | "alta" | "critica";
}

export interface ResultadoIngestaoChatbot {
  duplicate: boolean;
  ocorrenciaId: string;
  registroImportadoId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function soDigitos(v: string): string {
  return v.replace(/\D/g, "");
}

function cpfValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const mod = (soma * 10) % 11;
    return mod === 10 ? 0 : mod;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

function formatCpfFull(raw: string | null): string {
  if (!raw) return "Não informado";
  const d = soDigitos(raw);
  if (d.length !== 11) return raw;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

function formatPhoneFull(raw: string | null): string {
  if (!raw) return "Não informado";
  const d = soDigitos(raw);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6, 10)}`;
  return raw;
}

function maskCpf(raw: string | null): string {
  if (!raw) return "Não informado";
  const d = soDigitos(raw);
  if (d.length !== 11) return "Não informado";
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

function maskPhone(raw: string | null): string {
  if (!raw) return "Não informado";
  const d = soDigitos(raw);
  if (d.length < 10) return "Não informado";
  const ddd = d.slice(0, 2);
  const lead = d.length === 11 ? d[2] : "";
  const tail = d.slice(-4);
  return `(${ddd}) ${lead}****-${tail}`;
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

function mapReportStatus(
  status: string,
  hasDelivery: boolean,
): WhatsAppReport["status"] {
  if (hasDelivery) return "Na entrega";
  if (status === "recebida") return "Sem triagem";
  return "Triado";
}

function formatCadUnico(resultado: string | null, resumo: string | null): string {
  switch (resultado) {
    case "localizado":
      return resumo ? `Cadastro localizado · ${resumo}` : "Cadastro localizado no CadÚnico";
    case "nao_localizado":
      return "Família não localizada no CadÚnico";
    case "indisponivel":
      return "Serviço CadÚnico indisponível no momento";
    case "erro":
      return "Erro na consulta CadÚnico";
    case "pendente":
      return "Consulta CadÚnico pendente";
    default:
      return "Não consultado (aguarda convênio)";
  }
}

export function contarFiltrosRelatos(
  reports: readonly WhatsAppReport[],
): Record<ReportFilter, number> {
  return {
    all: reports.length,
    natural: reports.filter((r) => r.category === "natural").length,
    individual: reports.filter((r) => r.category === "individual").length,
    untriaged: reports.filter((r) => r.status === "Sem triagem").length,
    vulnerable: reports.filter((r) => r.vulnerabilities.length > 0).length,
  };
}

export async function listarRelatosWhatsApp(
  operator: Operator,
): Promise<WhatsAppReportListDto> {
  if (!operator.permissionCodes.includes("ocorrencia.ler")) {
    throw new WhatsAppIngestionError(
      "A permissão ocorrencia.ler é necessária.",
      403,
    );
  }

  const databaseConfigured = Boolean(process.env.DATABASE_URL?.trim());
  if (operator.simulation || !databaseConfigured) {
    return {
      simulated: true,
      databaseConfigured,
      reports: whatsappReportsDemo,
      counts: contarFiltrosRelatos(whatsappReportsDemo),
    };
  }

  return withReadOnlyTransaction(
    { userId: operator.id },
    async (client): Promise<WhatsAppReportListDto> => {
      const res = await client.query<{
        id: string;
        recebido_em: Date;
        classificacao: "natural" | "individual";
        descricao: string;
        tipo_nome: string;
        evento_nome: string | null;
        protocolo_numero: string | null;
        familia_ocorrencia_id: string | null;
        prioridade_alta: boolean;
        situacao: string;
        has_delivery: boolean;
        pessoa_nome: string | null;
        pessoa_cpf: string | null;
        pessoa_telefone: string | null;
        logradouro: string | null;
        numero: string | null;
        bairro: string | null;
        moradores: number;
        vulnerabilidades: string[];
        cad_resultado: string | null;
        cad_resumo: string | null;
        fotos: Array<{ label: string; chave: string }>;
      }>(
        `SELECT
           o.id::text,
           o.recebido_em,
           o.classificacao,
           o.descricao,
           tipo.nome AS tipo_nome,
           ev.nome AS evento_nome,
           (
             SELECT p.numero
             FROM dc.protocolo p
             WHERE p.ocorrencia_id = o.id
               AND p.situacao <> 'cancelado'
             ORDER BY p.aberto_em DESC
             LIMIT 1
           ) AS protocolo_numero,
           (
             SELECT fo0.id::text
             FROM dc.familia_ocorrencia fo0
             WHERE fo0.ocorrencia_id = o.id
             ORDER BY fo0.id
             LIMIT 1
           ) AS familia_ocorrencia_id,
           EXISTS (
             SELECT 1
             FROM dc.protocolo p
             JOIN dc.entrega ent ON ent.protocolo_id = p.id
             WHERE p.ocorrencia_id = o.id
               AND ent.situacao IN ('planejada', 'em_rota', 'realizada')
           ) AS has_delivery,
           (
             SELECT pe.nome
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_nome,
           (
             SELECT pe.cpf
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_cpf,
           (
             SELECT pe.telefone
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_telefone,
           loc.logradouro,
           loc.numero,
           loc.bairro,
           o.situacao,
           (o.situacao = 'recebida') AS prioridade_alta,
           coalesce(
             (SELECT max(fo.moradores_declarados) FROM dc.familia_ocorrencia fo WHERE fo.ocorrencia_id = o.id),
             (SELECT count(*)::int FROM dc.pessoa_ocorrencia po2 WHERE po2.ocorrencia_id = o.id),
             1
           ) AS moradores,
           coalesce(
             (
               SELECT array_agg(DISTINCT cv.nome)
               FROM dc.pessoa_ocorrencia po3
               JOIN dc.pessoa_vulnerabilidade pv ON pv.pessoa_id = po3.pessoa_id AND pv.fim IS NULL
               JOIN dc.condicao_vulnerabilidade cv ON cv.id = pv.condicao_id
               WHERE po3.ocorrencia_id = o.id
             ),
             '{}'
           ) AS vulnerabilidades,
           (
             SELECT c.resultado
             FROM dc.consulta_cad_unico c
             WHERE c.pessoa_id IN (SELECT po4.pessoa_id FROM dc.pessoa_ocorrencia po4 WHERE po4.ocorrencia_id = o.id)
                OR c.familia_id IN (SELECT fo4.familia_id FROM dc.familia_ocorrencia fo4 WHERE fo4.ocorrencia_id = o.id)
             ORDER BY c.solicitada_em DESC
             LIMIT 1
           ) AS cad_resultado,
           (
             SELECT c.resumo
             FROM dc.consulta_cad_unico c
             WHERE c.pessoa_id IN (SELECT po5.pessoa_id FROM dc.pessoa_ocorrencia po5 WHERE po5.ocorrencia_id = o.id)
                OR c.familia_id IN (SELECT fo5.familia_id FROM dc.familia_ocorrencia fo5 WHERE fo5.ocorrencia_id = o.id)
             ORDER BY c.solicitada_em DESC
             LIMIT 1
           ) AS cad_resumo,
           coalesce(
             (
               SELECT json_agg(
                 json_build_object(
                   'label', coalesce(oa.legenda, arq.nome_original),
                   'chave', arq.chave_armazenamento
                 )
                 ORDER BY arq.recebido_em
               )
               FROM dc.ocorrencia_arquivo oa
               JOIN dc.arquivo arq ON arq.id = oa.arquivo_id
               WHERE oa.ocorrencia_id = o.id AND arq.situacao <> 'removido'
             ),
             '[]'::json
           ) AS fotos
         FROM dc.ocorrencia o
         JOIN dc.tipo_ocorrencia tipo ON tipo.id = o.tipo_ocorrencia_id
         JOIN dc.local loc ON loc.id = o.local_id
         LEFT JOIN dc.evento_desastre ev ON ev.id = o.evento_id
         ORDER BY o.recebido_em DESC
         LIMIT 100`,
      );

      const reports: WhatsAppReport[] = res.rows.map((row) => {
        const endPartes = [row.logradouro, row.numero, row.bairro].filter(Boolean);
        return {
          id: `OC-${row.id.slice(0, 8).toUpperCase()}`,
          occurrenceId: row.id,
          description: row.descricao,
          protocolNumber: row.protocolo_numero,
          familyOccurrenceId: row.familia_ocorrencia_id,
          receivedAt: formatHourPtBr(row.recebido_em),
          person: row.pessoa_nome ?? "Solicitante não identificado",
          neighborhood: row.bairro ?? "Pelotas",
          loss: row.tipo_nome,
          vulnerabilities: row.vulnerabilidades,
          status: mapReportStatus(row.situacao, row.has_delivery),
          category: row.classificacao,
          event: row.evento_nome ?? row.tipo_nome,
          priority: row.prioridade_alta ? "alta" : "normal",
          cpf: maskCpf(row.pessoa_cpf),
          phone: maskPhone(row.pessoa_telefone),
          address: endPartes.join(", ") || "Localização em análise",
          familySize: Math.max(1, row.moradores),
          vulnerabilityDetails:
            row.vulnerabilidades.length > 0
              ? row.vulnerabilidades.join(" · ")
              : "Nenhuma condição declarada",
          cadUnico: formatCadUnico(row.cad_resultado, row.cad_resumo),
          photos: row.fotos.map((item) => item.label),
          photoItems: row.fotos.map((item) => ({
            label: item.label,
            url: item.chave.startsWith("/mock-relatos/") ? item.chave : undefined,
          })),
        };
      });

      return {
        simulated: false,
        databaseConfigured: true,
        reports,
        counts: contarFiltrosRelatos(reports),
      };
    },
  );
}

const VULNERABILIDADE_SINONIMOS: Record<string, string> = {
  deficiencia: "deficiencia",
  pcd: "deficiencia",
  dependencia_cuidados: "dependencia_cuidados",
  idoso: "dependencia_cuidados",
  crianca: "dependencia_cuidados",
  gestante: "gestante",
  mobilidade_reduzida: "mobilidade_reduzida",
};

function validarEntradaChatbot(raw: unknown): EntradaRelatoChatbot {
  if (!isRecord(raw)) {
    throw new WhatsAppIngestionError("Payload de relato inválido.", 400);
  }
  const chaveExterna =
    typeof raw.chaveExterna === "string" ? raw.chaveExterna.trim() : "";
  if (chaveExterna.length < 3 || chaveExterna.length > 120) {
    throw new WhatsAppIngestionError("chaveExterna obrigatória (3–120 caracteres).", 400);
  }
  const classificacao = raw.classificacao;
  if (classificacao !== "natural" && classificacao !== "individual") {
    throw new WhatsAppIngestionError("classificacao deve ser 'natural' ou 'individual'.", 400);
  }
  const tipoCodigo =
    typeof raw.tipoCodigo === "string" ? raw.tipoCodigo.trim() : "";
  if (!tipoCodigo) {
    throw new WhatsAppIngestionError("tipoCodigo obrigatório.", 400);
  }
  const nome = typeof raw.nome === "string" ? raw.nome.trim() : "";
  if (nome.length < 2 || nome.length > 120) {
    throw new WhatsAppIngestionError("Nome do solicitante obrigatório.", 400);
  }
  const cpfRaw = typeof raw.cpf === "string" ? soDigitos(raw.cpf) : "";
  if (cpfRaw && !cpfValido(cpfRaw)) {
    throw new WhatsAppIngestionError("CPF inválido.", 400);
  }
  const telefoneRaw =
    typeof raw.telefone === "string" ? soDigitos(raw.telefone) : "";
  if (telefoneRaw && (telefoneRaw.length < 10 || telefoneRaw.length > 11)) {
    throw new WhatsAppIngestionError("Telefone inválido.", 400);
  }
  const bairro = typeof raw.bairro === "string" ? raw.bairro.trim() : "";
  if (bairro.length < 2 || bairro.length > 120) {
    throw new WhatsAppIngestionError("Bairro obrigatório.", 400);
  }
  const descricao =
    typeof raw.descricao === "string" ? raw.descricao.trim() : "";
  if (descricao.length < 3 || descricao.length > 1000) {
    throw new WhatsAppIngestionError("Descrição obrigatória (3–1000 caracteres).", 400);
  }
  const moradores =
    typeof raw.moradores === "number" &&
    Number.isInteger(raw.moradores) &&
    raw.moradores >= 1 &&
    raw.moradores <= 30
      ? raw.moradores
      : 1;

  const prioridadeValidas = new Set([
    "nao_avaliada",
    "baixa",
    "media",
    "alta",
    "critica",
  ]);
  const prioridade =
    typeof raw.prioridade === "string" && prioridadeValidas.has(raw.prioridade)
      ? (raw.prioridade as EntradaRelatoChatbot["prioridade"])
      : "nao_avaliada";

  const vulnerabilidades = Array.isArray(raw.vulnerabilidades)
    ? Array.from(
        new Set(
          raw.vulnerabilidades
            .filter((v): v is string => typeof v === "string")
            .map(
              (v) =>
                VULNERABILIDADE_SINONIMOS[v.trim().toLowerCase()] ?? "",
            )
            .filter(Boolean),
        ),
      )
    : [];

  return {
    chaveExterna,
    versaoOrigem:
      typeof raw.versaoOrigem === "string" && raw.versaoOrigem.trim()
        ? raw.versaoOrigem.trim().slice(0, 40)
        : "1",
    classificacao,
    tipoCodigo,
    nome,
    cpf: cpfRaw || undefined,
    telefone: telefoneRaw || undefined,
    logradouro:
      typeof raw.logradouro === "string" ? raw.logradouro.trim().slice(0, 180) : undefined,
    bairro,
    municipio:
      typeof raw.municipio === "string" && raw.municipio.trim()
        ? raw.municipio.trim().slice(0, 100)
        : "Pelotas",
    uf:
      typeof raw.uf === "string" && /^[A-Za-z]{2}$/.test(raw.uf.trim())
        ? raw.uf.trim().toUpperCase()
        : "RS",
    lat:
      typeof raw.lat === "number" && Number.isFinite(raw.lat) ? raw.lat : undefined,
    lng:
      typeof raw.lng === "number" && Number.isFinite(raw.lng) ? raw.lng : undefined,
    moradores,
    vulnerabilidades,
    descricao,
    prioridade,
  };
}

export async function ingerirRelatoChatbot(
  operator: Operator,
  entradaRaw: unknown,
): Promise<ResultadoIngestaoChatbot> {
  if (!operator.permissionCodes.includes("ocorrencia.escrever")) {
    throw new WhatsAppIngestionError(
      "A permissão ocorrencia.escrever é necessária.",
      403,
    );
  }
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "Ingestão indisponível na sessão de simulação.",
      403,
    );
  }

  const entrada = validarEntradaChatbot(entradaRaw);
  const hashConteudo = createHash("sha256")
    .update(JSON.stringify(entrada))
    .digest("hex");

  return withTransaction(
    {
      userId: operator.id,
      reason: "Ingestão idempotente de relato do chatbot WhatsApp",
    },
    async (client) => {
      const tipoRes = await client.query<{ id: string }>(
        "SELECT id FROM dc.tipo_ocorrencia WHERE codigo = $1 LIMIT 1",
        [entrada.tipoCodigo],
      );
      const tipoId = tipoRes.rows[0]?.id;
      if (!tipoId) {
        throw new WhatsAppIngestionError(
          `Tipo de ocorrência inválido: ${entrada.tipoCodigo}.`,
          422,
        );
      }

      let sistemaId: string;
      const sysRes = await client.query<{ id: string }>(
        "SELECT id FROM dc.sistema_origem WHERE codigo = 'chatbot_whatsapp' LIMIT 1",
      );
      if (sysRes.rows[0]) {
        sistemaId = sysRes.rows[0].id;
      } else {
        const createdSys = await client.query<{ id: string }>(
          `INSERT INTO dc.sistema_origem (codigo, nome, descricao, ativo)
           VALUES ('chatbot_whatsapp', 'Chatbot Defesa Civil WhatsApp', 'Canal oficial WhatsApp de relatos da população', true)
           RETURNING id`,
        );
        sistemaId = createdSys.rows[0].id;
      }

      const extRes = await client.query<{ id: string }>(
        `SELECT id FROM dc.registro_externo
         WHERE sistema_origem_id = $1 AND tipo_objeto = 'relato_whatsapp' AND chave_externa = $2
         LIMIT 1`,
        [sistemaId, entrada.chaveExterna],
      );
      let registroExternoId = extRes.rows[0]?.id;
      if (!registroExternoId) {
        const createdExt = await client.query<{ id: string }>(
          `INSERT INTO dc.registro_externo (sistema_origem_id, tipo_objeto, chave_externa)
           VALUES ($1, 'relato_whatsapp', $2)
           RETURNING id`,
          [sistemaId, entrada.chaveExterna],
        );
        registroExternoId = createdExt.rows[0].id;
      } else {
        const existente = await client.query<{
          id: string;
          hash_conteudo: string;
          ocorrencia_id: string | null;
        }>(
          `SELECT ri.id, ri.hash_conteudo,
                  (SELECT v.ocorrencia_id FROM dc.vinculo_importacao v
                   WHERE v.registro_importado_id = ri.id AND v.ocorrencia_id IS NOT NULL LIMIT 1) AS ocorrencia_id
           FROM dc.registro_importado ri
           WHERE ri.registro_externo_id = $1 AND ri.versao_origem = $2
           LIMIT 1`,
          [registroExternoId, entrada.versaoOrigem],
        );
        const dup = existente.rows[0];
        if (dup) {
          if (dup.hash_conteudo !== hashConteudo) {
            throw new WhatsAppIngestionError(
              "Mesma versão externa com conteúdo divergente; envie nova versão.",
              409,
            );
          }
          if (dup.ocorrencia_id) {
            return {
              duplicate: true,
              ocorrenciaId: dup.ocorrencia_id,
              registroImportadoId: dup.id,
            };
          }
        }
      }

      const loteKey = `whatsapp-${Date.now()}-${hashConteudo.slice(0, 8)}`;
      const loteRes = await client.query<{ id: string }>(
        `INSERT INTO dc.lote_importacao (sistema_origem_id, chave_lote, recebido_em, situacao)
         VALUES ($1, $2, clock_timestamp(), 'processando')
         RETURNING id`,
        [sistemaId, loteKey],
      );
      const loteId = loteRes.rows[0].id;

      const regRes = await client.query<{ id: string }>(
        `INSERT INTO dc.registro_importado (
           registro_externo_id, lote_id, versao_origem, hash_conteudo,
           referencia_payload, recebido_em, processado_em, situacao, tentativas
         )
         VALUES (
           $1, $2, $3, $4, $5, clock_timestamp(), clock_timestamp(), 'processado', 1
         )
         RETURNING id`,
        [
          registroExternoId,
          loteId,
          entrada.versaoOrigem,
          hashConteudo,
          `whatsapp://${entrada.chaveExterna}`,
        ],
      );
      const registroImportadoId = regRes.rows[0].id;

      const referenciaLocal = `Bairro ${entrada.bairro}`;
      const localRes = await client.query<{ id: string }>(
        `INSERT INTO dc.local (
           logradouro, bairro, municipio, uf, referencia, ponto, origem
         )
         VALUES (
           $1, $2, $3, $4, $5,
           CASE WHEN $6::double precision IS NOT NULL AND $7::double precision IS NOT NULL
             THEN public.ST_SetSRID(public.ST_MakePoint($7::double precision, $6::double precision), 4326)
             ELSE NULL
           END,
           'chatbot_whatsapp'
         )
         RETURNING id`,
        [
          entrada.logradouro || null,
          entrada.bairro,
          entrada.municipio,
          entrada.uf,
          referenciaLocal,
          entrada.lat ?? null,
          entrada.lng ?? null,
        ],
      );
      const localId = localRes.rows[0].id;

      let pessoaId: string | undefined;
      if (entrada.cpf) {
        const existingPerson = await client.query<{ id: string }>(
          "SELECT id FROM dc.pessoa WHERE cpf = $1 LIMIT 1",
          [entrada.cpf],
        );
        pessoaId = existingPerson.rows[0]?.id;
      }
      if (!pessoaId) {
        const personRes = await client.query<{ id: string }>(
          `INSERT INTO dc.pessoa (nome, cpf, telefone)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [entrada.nome, entrada.cpf ?? null, entrada.telefone ?? null],
        );
        pessoaId = personRes.rows[0].id;
      }

      const famRes = await client.query<{ id: string }>(
        `INSERT INTO dc.familia (responsavel_id, cadastrada_em, observacao, registro_origem_id)
         VALUES ($1, clock_timestamp(), 'Família declarada via chatbot WhatsApp', $2)
         RETURNING id`,
        [pessoaId, registroImportadoId],
      );
      const familiaId = famRes.rows[0].id;

      await client.query(
        `INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
         VALUES ($1, $2, 'responsavel', CURRENT_DATE)`,
        [familiaId, pessoaId],
      );

      for (const codigoVuln of entrada.vulnerabilidades ?? []) {
        const condRes = await client.query<{ id: string }>(
          "SELECT id FROM dc.condicao_vulnerabilidade WHERE codigo = $1 LIMIT 1",
          [codigoVuln],
        );
        const condId = condRes.rows[0]?.id;
        if (condId) {
          await client.query(
            `INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem)
             VALUES ($1, $2, CURRENT_DATE, 'declarada', 'chatbot_whatsapp')`,
            [pessoaId, condId],
          );
        }
      }

      const occRes = await client.query<{ id: string }>(
        `INSERT INTO dc.ocorrencia (
           classificacao, tipo_ocorrencia_id, local_id, recebido_em,
           descricao, prioridade, situacao, registro_origem_id
         )
         VALUES (
           $1, $2, $3, clock_timestamp(), $4, $5, 'recebida', $6
         )
         RETURNING id`,
        [
          entrada.classificacao,
          tipoId,
          localId,
          entrada.descricao,
          entrada.prioridade ?? "nao_avaliada",
          registroImportadoId,
        ],
      );
      const ocorrenciaId = occRes.rows[0].id;

      await client.query(
        `INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem)
         VALUES ($1, $2, $3, $4, clock_timestamp(), 'chatbot_whatsapp')`,
        [familiaId, ocorrenciaId, entrada.moradores ?? 1, entrada.descricao],
      );

      await client.query(
        `INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem)
         VALUES ($1, $2, 'solicitante', clock_timestamp(), 'chatbot_whatsapp')`,
        [pessoaId, ocorrenciaId],
      );

      await client.query(
        `INSERT INTO dc.vinculo_importacao (registro_importado_id, pessoa_id, acao, aplicado_em)
         VALUES ($1, $2, 'vinculado', clock_timestamp())`,
        [registroImportadoId, pessoaId],
      );
      await client.query(
        `INSERT INTO dc.vinculo_importacao (registro_importado_id, familia_id, acao, aplicado_em)
         VALUES ($1, $2, 'criado', clock_timestamp())`,
        [registroImportadoId, familiaId],
      );
      await client.query(
        `INSERT INTO dc.vinculo_importacao (registro_importado_id, ocorrencia_id, acao, aplicado_em)
         VALUES ($1, $2, 'criado', clock_timestamp())`,
        [registroImportadoId, ocorrenciaId],
      );

      await client.query(
        `UPDATE dc.lote_importacao
         SET situacao = 'concluido', concluido_em = clock_timestamp(), atualizado_em = clock_timestamp()
         WHERE id = $1`,
        [loteId],
      );

      return {
        duplicate: false,
        ocorrenciaId,
        registroImportadoId,
      };
    },
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(id: string, rotulo = "Identificador"): string {
  if (!UUID_REGEX.test(id)) {
    throw new WhatsAppIngestionError(`${rotulo} inválido.`, 400);
  }
  return id;
}

export interface MaterialAtivoRelatoDto {
  id: string;
  code: string;
  name: string;
  unit: string;
  fractional: boolean;
}

export interface DadosCompletosRelatoDto {
  occurrenceId: string;
  personName: string;
  cpf: string;
  cpfRestricted: boolean;
  cpfRestriction?: string;
  phone: string;
  phoneRestricted: boolean;
  phoneRestriction?: string;
  address: string;
  description: string;
  auditId: string;
  recordedAt: string;
}

export interface ResultadoAberturaProtocoloRelatoDto {
  alreadyExists: boolean;
  protocolId: string;
  protocolNumber: string;
}

export interface ResultadoInclusaoEntregaRelatoDto {
  deliveryId: string;
  protocolNumber: string;
  familyOccurrenceId: string;
}

export async function listarMateriaisAtivosParaRelatos(
  operator: Operator,
): Promise<MaterialAtivoRelatoDto[]> {
  if (operator.simulation || !process.env.DATABASE_URL?.trim()) {
    return [];
  }
  if (!operator.permissionCodes.includes("entrega.gerenciar")) {
    return [];
  }
  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const res = await client.query<{
      id: string;
      code: string;
      name: string;
      unit: string;
      fractional: boolean;
    }>(
      `SELECT id::text, codigo AS code, nome AS name, unidade AS unit, fracionavel AS fractional
       FROM dc.material
       WHERE ativo
       ORDER BY nome`,
    );
    return res.rows;
  });
}

export async function consultarDadosCompletosRelato(
  operator: Operator,
  occurrenceIdRaw: string,
  rawInput: unknown,
): Promise<DadosCompletosRelatoDto> {
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "Consulta auditada indisponível na sessão de simulação.",
      403,
    );
  }
  const hasScope = ["pessoa.documento.ler", "pessoa.contato.ler", "ocorrencia.escrever", "protocolo.gerenciar"]
    .some((perm) => operator.permissionCodes.includes(perm));
  if (!hasScope) {
    throw new WhatsAppIngestionError(
      "Permissão insuficiente para visualizar dados detalhados deste relato.",
      403,
    );
  }

  const occurrenceId = assertUuid(occurrenceIdRaw, "Relato");
  const motivo = isRecord(rawInput) && typeof rawInput.motivo === "string"
    ? rawInput.motivo.trim()
    : "";
  if (motivo.length < 5 || motivo.length > 300) {
    throw new WhatsAppIngestionError(
      "Informe uma justificativa entre 5 e 300 caracteres para registrar o acesso.",
      400,
    );
  }

  return withTransaction(
    { userId: operator.id, reason: motivo },
    async (client) => {
      const res = await client.query<{
        id: string;
        descricao: string;
        logradouro: string | null;
        numero: string | null;
        bairro: string | null;
        municipio: string;
        uf: string;
        pessoa_nome: string | null;
        pessoa_cpf: string | null;
        pessoa_telefone: string | null;
      }>(
        `SELECT
           o.id::text,
           o.descricao,
           loc.logradouro,
           loc.numero,
           loc.bairro,
           loc.municipio,
           loc.uf,
           (
             SELECT pe.nome
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_nome,
           (
             SELECT pe.cpf
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_cpf,
           (
             SELECT pe.telefone
             FROM dc.pessoa_ocorrencia po
             JOIN dc.pessoa pe ON pe.id = po.pessoa_id
             WHERE po.ocorrencia_id = o.id
               AND po.papel IN ('solicitante', 'afetada', 'contato')
             ORDER BY po.id
             LIMIT 1
           ) AS pessoa_telefone
         FROM dc.ocorrencia o
         JOIN dc.local loc ON loc.id = o.local_id
         WHERE o.id = $1`,
        [occurrenceId],
      );

      const row = res.rows[0];
      if (!row) {
        throw new WhatsAppIngestionError("Relato não encontrado.", 404);
      }

      const canReadDoc = operator.permissionCodes.includes("pessoa.documento.ler");
      const canReadContact = operator.permissionCodes.includes("pessoa.contato.ler");

      const releasedFields = ["nome", "endereco", "descricao"];
      if (canReadDoc) releasedFields.push("cpf");
      if (canReadContact) releasedFields.push("telefone");

      const auditRes = await client.query<{ id: string; ocorrido_em: Date }>(
        `INSERT INTO dc.auditoria (
           usuario_id, acao, entidade, registro_id, ocorrido_em,
           motivo, campos_alterados, correlacao
         )
         VALUES (
           $1, 'LEITURA_DADOS_COMPLETOS', 'ocorrencia', $2, clock_timestamp(),
           $3, $4, nullif(current_setting('app.correlacao', true), '')
         )
         RETURNING id::text, ocorrido_em`,
        [operator.id, occurrenceId, motivo, releasedFields.join(",")],
      );

      const endereco = [
        [row.logradouro, row.numero].filter(Boolean).join(", "),
        row.bairro,
        `${row.municipio}/${row.uf}`,
      ]
        .filter(Boolean)
        .join(" · ");

      return {
        occurrenceId,
        personName: row.pessoa_nome ?? "Solicitante não identificado",
        cpf: canReadDoc ? formatCpfFull(row.pessoa_cpf) : maskCpf(row.pessoa_cpf),
        cpfRestricted: !canReadDoc,
        ...(canReadDoc
          ? {}
          : { cpfRestriction: "Exige permissão pessoa.documento.ler" }),
        phone: canReadContact
          ? formatPhoneFull(row.pessoa_telefone)
          : maskPhone(row.pessoa_telefone),
        phoneRestricted: !canReadContact,
        ...(canReadContact
          ? {}
          : { phoneRestriction: "Exige permissão pessoa.contato.ler" }),
        address: endereco || "Localização em análise",
        description: row.descricao,
        auditId: auditRes.rows[0].id,
        recordedAt: auditRes.rows[0].ocorrido_em.toISOString(),
      };
    },
  );
}

export async function abrirProtocoloDeRelato(
  operator: Operator,
  occurrenceIdRaw: string,
  rawInput: unknown,
): Promise<ResultadoAberturaProtocoloRelatoDto> {
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "Abertura de protocolo indisponível na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("protocolo.gerenciar")) {
    throw new WhatsAppIngestionError(
      "A permissão protocolo.gerenciar é necessária.",
      403,
    );
  }

  const occurrenceId = assertUuid(occurrenceIdRaw, "Relato");
  const input = isRecord(rawInput) ? rawInput : {};
  const finalidadeRaw =
    typeof input.finalidade === "string" ? input.finalidade.trim() : "";
  const finalidade =
    finalidadeRaw || "Atendimento individual originado em relato W04";
  if (finalidade.length < 5 || finalidade.length > 240) {
    throw new WhatsAppIngestionError(
      "Informe uma finalidade entre 5 e 240 caracteres.",
      400,
    );
  }
  const solicitarLaudo = input.solicitarLaudo === true;

  return withTransaction(
    { userId: operator.id, reason: "Abertura de protocolo individual a partir de relato W04" },
    async (client) => {
      const occRes = await client.query<{
        id: string;
        local_id: string;
        imovel_id: string | null;
        situacao: string;
      }>(
        `SELECT id::text, local_id::text, imovel_id::text, situacao
         FROM dc.ocorrencia
         WHERE id = $1
         FOR UPDATE`,
        [occurrenceId],
      );
      const occ = occRes.rows[0];
      if (!occ) {
        throw new WhatsAppIngestionError("Relato não encontrado.", 404);
      }

      const existingProtocol = await client.query<{ id: string; numero: string }>(
        `SELECT id::text, numero
         FROM dc.protocolo
         WHERE ocorrencia_id = $1
         ORDER BY aberto_em DESC
         LIMIT 1`,
        [occurrenceId],
      );
      if (existingProtocol.rows[0]) {
        return {
          alreadyExists: true,
          protocolId: existingProtocol.rows[0].id,
          protocolNumber: existingProtocol.rows[0].numero,
        };
      }

      let imovelId = occ.imovel_id;
      if (!imovelId) {
        const imovelRes = await client.query<{ id: string }>(
          `INSERT INTO dc.imovel (local_id, tipo, descricao)
           VALUES ($1, 'residencia', 'Moradia vinculada ao relato W04')
           RETURNING id::text`,
          [occ.local_id],
        );
        imovelId = imovelRes.rows[0].id;
      }

      await client.query(
        `UPDATE dc.ocorrencia
         SET classificacao = 'individual',
             imovel_id = $2,
             situacao = CASE WHEN situacao = 'recebida' THEN 'em_triagem' ELSE situacao END
         WHERE id = $1`,
        [occurrenceId, imovelId],
      );

      const protocolNumber = await allocateNextProtocolNumber(client);
      const protocolRes = await client.query<{ id: string }>(
        `INSERT INTO dc.protocolo (numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
         VALUES ($1, $2, $3, clock_timestamp(), $4, 'aberto')
         RETURNING id::text`,
        [protocolNumber, occurrenceId, finalidade, operator.id],
      );
      const protocolId = protocolRes.rows[0].id;

      if (solicitarLaudo) {
        const personRes = await client.query<{ pessoa_id: string }>(
          `SELECT pessoa_id::text
           FROM dc.pessoa_ocorrencia
           WHERE ocorrencia_id = $1
           ORDER BY id
           LIMIT 1`,
          [occurrenceId],
        );
        const pessoaId = personRes.rows[0]?.pessoa_id;
        if (!pessoaId) {
          throw new WhatsAppIngestionError(
            "Solicitação de laudo exige solicitante identificado na ocorrência.",
            422,
          );
        }
        await client.query(
          `INSERT INTO dc.solicitacao_laudo (
             protocolo_id, solicitante_id, imovel_id, finalidade, solicitada_em, situacao
           )
           VALUES ($1, $2, $3, $4, clock_timestamp(), 'solicitada')`,
          [protocolId, pessoaId, imovelId, finalidade],
        );
      }

      return {
        alreadyExists: false,
        protocolId,
        protocolNumber,
      };
    },
  );
}

export async function incluirRelatoEmEntrega(
  operator: Operator,
  occurrenceIdRaw: string,
  rawInput: unknown,
): Promise<ResultadoInclusaoEntregaRelatoDto> {
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "Inclusão em entregas indisponível na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("entrega.gerenciar")) {
    throw new WhatsAppIngestionError(
      "A permissão entrega.gerenciar é necessária.",
      403,
    );
  }

  const occurrenceId = assertUuid(occurrenceIdRaw, "Relato");
  if (!isRecord(rawInput)) {
    throw new WhatsAppIngestionError("Dados de entrega inválidos.", 400);
  }

  const reasonRaw =
    typeof rawInput.reason === "string" ? rawInput.reason.trim() : "";
  const reason = reasonRaw || "Entrega planejada a partir de relato W04";
  if (reason.length < 3 || reason.length > 300) {
    throw new WhatsAppIngestionError(
      "Informe uma justificativa entre 3 e 300 caracteres.",
      400,
    );
  }

  const plannedAtIso =
    typeof rawInput.plannedAt === "string" && rawInput.plannedAt.trim()
      ? (() => {
          const parsed = Date.parse(rawInput.plannedAt);
          if (!Number.isFinite(parsed)) {
            throw new WhatsAppIngestionError("Data prevista inválida.", 400);
          }
          return new Date(parsed).toISOString();
        })()
      : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  if (!Array.isArray(rawInput.items) || rawInput.items.length === 0 || rawInput.items.length > 15) {
    throw new WhatsAppIngestionError(
      "Selecione entre 1 e 15 materiais para a entrega.",
      400,
    );
  }
  const items = rawInput.items.map((rawItem) => {
    if (!isRecord(rawItem)) {
      throw new WhatsAppIngestionError("Item de entrega inválido.", 400);
    }
    const materialId =
      typeof rawItem.materialId === "string"
        ? assertUuid(rawItem.materialId, "Material")
        : (() => {
            throw new WhatsAppIngestionError("Material obrigatório.", 400);
          })();
    const plannedStr =
      typeof rawItem.planned === "number"
        ? String(rawItem.planned)
        : typeof rawItem.planned === "string"
          ? rawItem.planned.trim()
          : "";
    if (!/^(?:0|[1-9]\d{0,10})(?:\.\d{1,3})?$/.test(plannedStr) || Number(plannedStr) <= 0) {
      throw new WhatsAppIngestionError("Quantidade planejada deve ser positiva.", 400);
    }
    return { materialId, planned: plannedStr };
  });
  if (new Set(items.map((item) => item.materialId)).size !== items.length) {
    throw new WhatsAppIngestionError(
      "Cada material deve aparecer uma única vez na entrega.",
      400,
    );
  }

  return withTransaction(
    { userId: operator.id, reason },
    async (client) => {
      const occRes = await client.query<{ id: string; descricao: string; situacao: string }>(
        `SELECT id::text, descricao, situacao
         FROM dc.ocorrencia
         WHERE id = $1
         FOR UPDATE`,
        [occurrenceId],
      );
      const occ = occRes.rows[0];
      if (!occ) {
        throw new WhatsAppIngestionError("Relato não encontrado.", 404);
      }

      for (const item of items) {
        const matRes = await client.query<{ fracionavel: boolean }>(
          `SELECT fracionavel FROM dc.material WHERE id = $1 AND ativo`,
          [item.materialId],
        );
        const mat = matRes.rows[0];
        if (!mat) {
          throw new WhatsAppIngestionError("Material inativo ou não encontrado.", 422);
        }
        if (!mat.fracionavel && !Number.isInteger(Number(item.planned))) {
          throw new WhatsAppIngestionError(
            "O material selecionado aceita apenas quantidades inteiras.",
            422,
          );
        }
      }

      const existingProt = await client.query<{
        id: string;
        numero: string;
        situacao: string;
      }>(
        `SELECT id::text, numero, situacao
         FROM dc.protocolo
         WHERE ocorrencia_id = $1
         ORDER BY aberto_em DESC
         LIMIT 1`,
        [occurrenceId],
      );

      let protocolId = existingProt.rows[0]?.id;
      let protocolNumber = existingProt.rows[0]?.numero;
      if (existingProt.rows[0] && ["encerrado", "cancelado"].includes(existingProt.rows[0].situacao)) {
        throw new WhatsAppIngestionError(
          "A ocorrência possui protocolo encerrado ou cancelado.",
          409,
        );
      }
      if (!protocolId) {
        protocolNumber = await allocateNextProtocolNumber(client);
        const createdProt = await client.query<{ id: string }>(
          `INSERT INTO dc.protocolo (numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
           VALUES ($1, $2, 'Entrega emergencial de materiais (W04)', clock_timestamp(), $3, 'aberto')
           RETURNING id::text`,
          [protocolNumber, occurrenceId, operator.id],
        );
        protocolId = createdProt.rows[0].id;
      }

      const famOccRes = await client.query<{ id: string }>(
        `SELECT id::text
         FROM dc.familia_ocorrencia
         WHERE ocorrencia_id = $1
         ORDER BY id
         LIMIT 1`,
        [occurrenceId],
      );
      let familyOccurrenceId = famOccRes.rows[0]?.id;
      if (!familyOccurrenceId) {
        const personRes = await client.query<{ pessoa_id: string }>(
          `SELECT pessoa_id::text
           FROM dc.pessoa_ocorrencia
           WHERE ocorrencia_id = $1
           ORDER BY id
           LIMIT 1`,
          [occurrenceId],
        );
        const pessoaId = personRes.rows[0]?.pessoa_id ?? null;
        const createdFam = await client.query<{ id: string }>(
          `INSERT INTO dc.familia (responsavel_id, cadastrada_em, observacao)
           VALUES ($1, clock_timestamp(), 'Família vinculada na programação de entrega (W04)')
           RETURNING id::text`,
          [pessoaId],
        );
        const familiaId = createdFam.rows[0].id;
        if (pessoaId) {
          await client.query(
            `INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
             VALUES ($1, $2, 'responsavel', CURRENT_DATE)`,
            [familiaId, pessoaId],
          );
        }
        const createdFamOcc = await client.query<{ id: string }>(
          `INSERT INTO dc.familia_ocorrencia (
             familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem
           )
           VALUES ($1, $2, 1, $3, clock_timestamp(), 'entrega_w04')
           RETURNING id::text`,
          [familiaId, occurrenceId, occ.descricao],
        );
        familyOccurrenceId = createdFamOcc.rows[0].id;
      }

      const entregaRes = await client.query<{ id: string }>(
        `INSERT INTO dc.entrega (protocolo_id, familia_ocorrencia_id, situacao, prevista_em)
         VALUES ($1, $2, 'planejada', $3)
         RETURNING id::text`,
        [protocolId, familyOccurrenceId, plannedAtIso],
      );
      const deliveryId = entregaRes.rows[0].id;

      for (const item of items) {
        await client.query(
          `INSERT INTO dc.item_entrega (entrega_id, material_id, quantidade_planejada, quantidade_entregue)
           VALUES ($1, $2, $3, 0)`,
          [deliveryId, item.materialId, item.planned],
        );
      }

      await client.query(
        `UPDATE dc.ocorrencia
         SET situacao = 'em_atendimento'
         WHERE id = $1 AND situacao IN ('recebida', 'em_triagem')`,
        [occurrenceId],
      );

      return {
        deliveryId,
        protocolNumber: protocolNumber!,
        familyOccurrenceId,
      };
    },
    { isolationLevel: "READ COMMITTED" },
  );
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function gerarNumeroProtocolo(prefixo: "IND" | "ENT"): string {
  const ano = new Date().getFullYear();
  const sufixo = randomBytes(3).toString("hex").toUpperCase();
  return `PRT-${prefixo}-${ano}-${sufixo}`;
}

export async function abrirProtocoloIndividualDeRelato(
  operator: Operator,
  occurrenceId: string,
): Promise<{ protocolId: string; protocolNumber: string; created: boolean }> {
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "A abertura de protocolos está desabilitada na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("protocolo.gerenciar")) {
    throw new WhatsAppIngestionError(
      "A permissão protocolo.gerenciar é necessária para abrir protocolos individuais.",
      403,
    );
  }
  if (!uuidPattern.test(occurrenceId)) {
    throw new WhatsAppIngestionError("Identificador de ocorrência inválido.", 400);
  }

  return withTransaction(
    {
      userId: operator.id,
      reason: `Abertura de protocolo individual a partir do relato ${occurrenceId}`,
    },
    async (client) => {
      const occRes = await client.query<{
        id: string;
        classificacao: "natural" | "individual";
        situacao: string;
      }>(
        `SELECT id, classificacao, situacao
         FROM dc.ocorrencia
         WHERE id = $1
         FOR UPDATE`,
        [occurrenceId],
      );
      const occ = occRes.rows[0];
      if (!occ) {
        throw new WhatsAppIngestionError("Relato não encontrado.", 400);
      }
      if (occ.classificacao !== "individual") {
        throw new WhatsAppIngestionError(
          "Protocolos individuais se aplicam apenas a relatos de desastre individual.",
          422,
        );
      }

      const existing = await client.query<{ id: string; numero: string }>(
        `SELECT id, numero
         FROM dc.protocolo
         WHERE ocorrencia_id = $1
           AND situacao <> 'cancelado'
         ORDER BY aberto_em DESC
         LIMIT 1`,
        [occurrenceId],
      );
      if (existing.rows[0]) {
        return {
          protocolId: existing.rows[0].id,
          protocolNumber: existing.rows[0].numero,
          created: false,
        };
      }

      const numero = gerarNumeroProtocolo("IND");
      const created = await client.query<{ id: string; numero: string }>(
        `INSERT INTO dc.protocolo (
           numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao
         )
         VALUES (
           $1, $2, 'Atendimento individual (relato WhatsApp)',
           clock_timestamp(), $3, 'aberto'
         )
         RETURNING id, numero`,
        [numero, occurrenceId, operator.id],
      );

      if (occ.situacao === "recebida") {
        await client.query(
          `UPDATE dc.ocorrencia
           SET situacao = 'em_atendimento', atualizado_em = clock_timestamp()
           WHERE id = $1`,
          [occurrenceId],
        );
      }

      return {
        protocolId: created.rows[0].id,
        protocolNumber: created.rows[0].numero,
        created: true,
      };
    },
  );
}

export async function prepararEntregaDeRelato(
  operator: Operator,
  occurrenceId: string,
): Promise<{
  protocolId: string;
  protocolNumber: string;
  familyOccurrenceId: string;
  targetValue: string;
}> {
  if (operator.simulation) {
    throw new WhatsAppIngestionError(
      "O planejamento de entregas está desabilitado na sessão de simulação.",
      403,
    );
  }
  if (!operator.permissionCodes.includes("entrega.gerenciar")) {
    throw new WhatsAppIngestionError(
      "A permissão entrega.gerenciar é necessária para incluir relatos em entregas.",
      403,
    );
  }
  if (!uuidPattern.test(occurrenceId)) {
    throw new WhatsAppIngestionError("Identificador de ocorrência inválido.", 400);
  }

  return withTransaction(
    {
      userId: operator.id,
      reason: `Preparação de entrega de materiais a partir do relato ${occurrenceId}`,
    },
    async (client) => {
      const occRes = await client.query<{ id: string; situacao: string }>(
        `SELECT id, situacao
         FROM dc.ocorrencia
         WHERE id = $1
         FOR UPDATE`,
        [occurrenceId],
      );
      const occ = occRes.rows[0];
      if (!occ) {
        throw new WhatsAppIngestionError("Relato não encontrado.", 400);
      }

      let familyOccurrenceId: string | undefined;
      const famOccRes = await client.query<{ id: string }>(
        `SELECT id
         FROM dc.familia_ocorrencia
         WHERE ocorrencia_id = $1
         ORDER BY registrado_em DESC, id
         LIMIT 1`,
        [occurrenceId],
      );
      familyOccurrenceId = famOccRes.rows[0]?.id;

      if (!familyOccurrenceId) {
        const personRes = await client.query<{ pessoa_id: string }>(
          `SELECT pessoa_id
           FROM dc.pessoa_ocorrencia
           WHERE ocorrencia_id = $1
           ORDER BY id
           LIMIT 1`,
          [occurrenceId],
        );
        const pessoaId = personRes.rows[0]?.pessoa_id;
        if (!pessoaId) {
          throw new WhatsAppIngestionError(
            "Este relato não possui solicitante ou família vinculada para entrega.",
            422,
          );
        }
        const famRes = await client.query<{ id: string }>(
          `INSERT INTO dc.familia (responsavel_id, cadastrada_em, observacao)
           VALUES ($1, clock_timestamp(), 'Família vinculada na triagem de relato WhatsApp')
           RETURNING id`,
          [pessoaId],
        );
        const familiaId = famRes.rows[0].id;
        await client.query(
          `INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
           VALUES ($1, $2, 'responsavel', CURRENT_DATE)`,
          [familiaId, pessoaId],
        );
        const createdFamOcc = await client.query<{ id: string }>(
          `INSERT INTO dc.familia_ocorrencia (
             familia_id, ocorrencia_id, moradores_declarados, registrado_em, origem
           )
           VALUES ($1, $2, 1, clock_timestamp(), 'triagem_whatsapp')
           RETURNING id`,
          [familiaId, occurrenceId],
        );
        familyOccurrenceId = createdFamOcc.rows[0].id;
      }

      let protocolId: string;
      let protocolNumber: string;
      const existingProto = await client.query<{ id: string; numero: string }>(
        `SELECT id, numero
         FROM dc.protocolo
         WHERE ocorrencia_id = $1
           AND situacao NOT IN ('encerrado', 'cancelado')
         ORDER BY aberto_em DESC
         LIMIT 1`,
        [occurrenceId],
      );
      if (existingProto.rows[0]) {
        protocolId = existingProto.rows[0].id;
        protocolNumber = existingProto.rows[0].numero;
      } else {
        const numero = gerarNumeroProtocolo("ENT");
        const createdProto = await client.query<{ id: string; numero: string }>(
          `INSERT INTO dc.protocolo (
             numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao
           )
           VALUES (
             $1, $2, 'Entrega emergencial de materiais (relato WhatsApp)',
             clock_timestamp(), $3, 'aberto'
           )
           RETURNING id, numero`,
          [numero, occurrenceId, operator.id],
        );
        protocolId = createdProto.rows[0].id;
        protocolNumber = createdProto.rows[0].numero;
      }

      if (occ.situacao === "recebida") {
        await client.query(
          `UPDATE dc.ocorrencia
           SET situacao = 'em_atendimento', atualizado_em = clock_timestamp()
           WHERE id = $1`,
          [occurrenceId],
        );
      }

      return {
        protocolId,
        protocolNumber,
        familyOccurrenceId,
        targetValue: `${protocolId}:${familyOccurrenceId}`,
      };
    },
  );
}

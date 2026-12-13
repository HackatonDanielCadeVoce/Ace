import "server-only";

import { withReadOnlyTransaction, withTransaction } from "@/lib/db-transaction";
import type { Operator } from "@/lib/operator-auth";
import { allocateNextProtocolNumber } from "@/lib/protocol-sequence";

export const INDIVIDUAL_PROTOCOL_TYPES = [
  { codigo: "risco_desabamento", label: "Risco de desabamento" },
  { codigo: "moradia_irregular", label: "Moradia em área irregular" },
  { codigo: "arvore_em_risco", label: "Árvore em risco de queda" },
  { codigo: "queda_arvore", label: "Queda de árvore" },
  { codigo: "incendio", label: "Incêndio residencial" },
  { codigo: "outro", label: "Outro" },
] as const;

export interface ActiveAgencyOption {
  id: string;
  name: string;
  sigla: string | null;
}

export class ProtocolCreationError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 409 | 422,
  ) {
    super(message);
    this.name = "ProtocolCreationError";
  }
}

const VALID_TYPE_CODES = new Set<string>(
  INDIVIDUAL_PROTOCOL_TYPES.map((item) => item.codigo),
);
const VALID_PRIORITIES = new Set(["baixa", "media", "alta", "critica"]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

export async function listActiveAgenciesForProtocol(
  operator: Operator,
): Promise<ActiveAgencyOption[]> {
  if (operator.simulation || !process.env.DATABASE_URL?.trim()) {
    return [];
  }
  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const res = await client.query<{
      id: string;
      name: string;
      sigla: string | null;
    }>(
      `SELECT id::text, nome AS name, sigla
       FROM dc.orgao
       WHERE ativo
       ORDER BY nome`,
    );
    return res.rows;
  });
}

export async function createManualProtocol(
  operator: Operator,
  rawInput: unknown,
): Promise<{ id: string; numero: string }> {
  if (operator.simulation) {
    throw new ProtocolCreationError(
      "Abertura manual de protocolo indisponível na sessão de simulação.",
      403,
    );
  }
  if (
    !operator.permissionCodes.includes("protocolo.gerenciar") &&
    !operator.permissionCodes.includes("ocorrencia.escrever")
  ) {
    throw new ProtocolCreationError(
      "É necessária a permissão protocolo.gerenciar ou ocorrencia.escrever.",
      403,
    );
  }
  if (!isRecord(rawInput)) {
    throw new ProtocolCreationError("Dados inválidos para protocolo.", 400);
  }

  const tipoCodigo =
    typeof rawInput.tipoCodigo === "string" ? rawInput.tipoCodigo.trim() : "";
  if (!VALID_TYPE_CODES.has(tipoCodigo)) {
    throw new ProtocolCreationError("Tipo de ocorrência individual inválido.", 400);
  }

  const finalidade =
    typeof rawInput.finalidade === "string" ? rawInput.finalidade.trim() : "";
  if (finalidade.length < 5 || finalidade.length > 240) {
    throw new ProtocolCreationError(
      "Informe uma finalidade entre 5 e 240 caracteres.",
      400,
    );
  }

  const descricao =
    typeof rawInput.descricao === "string" ? rawInput.descricao.trim() : "";
  if (descricao.length < 5 || descricao.length > 1000) {
    throw new ProtocolCreationError(
      "Informe uma descrição entre 5 e 1000 caracteres.",
      400,
    );
  }

  const prioridade =
    typeof rawInput.prioridade === "string" &&
    VALID_PRIORITIES.has(rawInput.prioridade.trim())
      ? rawInput.prioridade.trim()
      : "media";

  const bairro =
    typeof rawInput.bairro === "string" ? rawInput.bairro.trim() : "";
  if (bairro.length < 2 || bairro.length > 120) {
    throw new ProtocolCreationError("Informe o bairro (2–120 caracteres).", 400);
  }

  const logradouro =
    typeof rawInput.logradouro === "string"
      ? rawInput.logradouro.trim().slice(0, 180)
      : "";
  const numeroImovel =
    typeof rawInput.numero === "string"
      ? rawInput.numero.trim().slice(0, 30)
      : "";
  const cepRaw =
    typeof rawInput.cep === "string" ? soDigitos(rawInput.cep) : "";
  if (cepRaw && cepRaw.length !== 8) {
    throw new ProtocolCreationError("CEP deve conter 8 dígitos.", 400);
  }

  const solicitarLaudo = rawInput.solicitarLaudo === true;
  const solicitanteNome =
    typeof rawInput.solicitanteNome === "string"
      ? rawInput.solicitanteNome.trim().slice(0, 120)
      : "";
  if (solicitarLaudo && solicitanteNome.length < 2) {
    throw new ProtocolCreationError(
      "Informe o nome do solicitante ao incluir uma solicitação de laudo.",
      400,
    );
  }
  const solicitanteCpf =
    typeof rawInput.solicitanteCpf === "string"
      ? soDigitos(rawInput.solicitanteCpf)
      : "";
  if (solicitanteCpf && !cpfValido(solicitanteCpf)) {
    throw new ProtocolCreationError("CPF do solicitante inválido.", 400);
  }
  const solicitanteTelefone =
    typeof rawInput.solicitanteTelefone === "string"
      ? soDigitos(rawInput.solicitanteTelefone)
      : "";
  if (
    solicitanteTelefone &&
    (solicitanteTelefone.length < 10 || solicitanteTelefone.length > 11)
  ) {
    throw new ProtocolCreationError(
      "Telefone do solicitante inválido (DDD + número).",
      400,
    );
  }
  if (solicitarLaudo && solicitanteNome.length < 2) {
    throw new ProtocolCreationError(
      "Informe o nome do solicitante para registrar pedido de laudo.",
      400,
    );
  }

  const orgaoEncaminhamentoId =
    typeof rawInput.orgaoEncaminhamentoId === "string" &&
    rawInput.orgaoEncaminhamentoId.trim()
      ? rawInput.orgaoEncaminhamentoId.trim()
      : null;
  if (orgaoEncaminhamentoId && !UUID_REGEX.test(orgaoEncaminhamentoId)) {
    throw new ProtocolCreationError("Órgão de encaminhamento inválido.", 400);
  }

  return withTransaction(
    { userId: operator.id, reason: "Abertura manual de protocolo individual (W07)" },
    async (client) => {
      const tipoRes = await client.query<{ id: string }>(
        "SELECT id::text FROM dc.tipo_ocorrencia WHERE codigo = $1 LIMIT 1",
        [tipoCodigo],
      );
      const tipoId = tipoRes.rows[0]?.id;
      if (!tipoId) {
        throw new ProtocolCreationError(
          `Tipo de ocorrência não encontrado: ${tipoCodigo}.`,
          422,
        );
      }

      if (orgaoEncaminhamentoId) {
        const orgRes = await client.query(
          "SELECT 1 FROM dc.orgao WHERE id = $1 AND ativo",
          [orgaoEncaminhamentoId],
        );
        if (!orgRes.rowCount) {
          throw new ProtocolCreationError(
            "Órgão de encaminhamento inativo ou inexistente.",
            422,
          );
        }
      }

      const referenciaLocal = logradouro ? null : `Bairro ${bairro}`;
      const localRes = await client.query<{ id: string }>(
        `INSERT INTO dc.local (
           logradouro, numero, bairro, municipio, uf, cep, referencia, origem
         )
         VALUES ($1, $2, $3, 'Pelotas', 'RS', $4, $5, 'operacao_interna')
         RETURNING id::text`,
        [
          logradouro || null,
          numeroImovel || null,
          bairro,
          cepRaw || null,
          referenciaLocal,
        ],
      );
      const localId = localRes.rows[0].id;

      const imovelRes = await client.query<{ id: string }>(
        `INSERT INTO dc.imovel (local_id, tipo, descricao)
         VALUES ($1, 'residencia', $2)
         RETURNING id::text`,
        [localId, `Atendimento individual (${tipoCodigo}) — ${bairro}`],
      );
      const imovelId = imovelRes.rows[0].id;

      const occRes = await client.query<{ id: string }>(
        `INSERT INTO dc.ocorrencia (
           classificacao, tipo_ocorrencia_id, local_id, imovel_id,
           recebido_em, descricao, prioridade, situacao
         )
         VALUES ('individual', $1, $2, $3, clock_timestamp(), $4, $5, 'em_triagem')
         RETURNING id::text`,
        [tipoId, localId, imovelId, descricao, prioridade],
      );
      const ocorrenciaId = occRes.rows[0].id;

      let pessoaId: string | null = null;
      if (solicitanteNome.length >= 2) {
        if (solicitanteCpf) {
          const existing = await client.query<{ id: string }>(
            "SELECT id::text FROM dc.pessoa WHERE cpf = $1 LIMIT 1",
            [solicitanteCpf],
          );
          pessoaId = existing.rows[0]?.id ?? null;
        }
        if (!pessoaId) {
          const inserted = await client.query<{ id: string }>(
            `INSERT INTO dc.pessoa (nome, cpf, telefone)
             VALUES ($1, $2, $3)
             RETURNING id::text`,
            [
              solicitanteNome,
              solicitanteCpf || null,
              solicitanteTelefone || null,
            ],
          );
          pessoaId = inserted.rows[0].id;
        }
        await client.query(
          `INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem)
           VALUES ($1, $2, 'solicitante', clock_timestamp(), 'operacao_interna')`,
          [pessoaId, ocorrenciaId],
        );
      }

      const numeroProtocolo = await allocateNextProtocolNumber(client);
      const protRes = await client.query<{ id: string }>(
        `INSERT INTO dc.protocolo (numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
         VALUES ($1, $2, $3, clock_timestamp(), $4, 'aberto')
         RETURNING id::text`,
        [numeroProtocolo, ocorrenciaId, finalidade, operator.id],
      );
      const protocoloId = protRes.rows[0].id;

      if (solicitarLaudo && pessoaId) {
        await client.query(
          `INSERT INTO dc.solicitacao_laudo (
             protocolo_id, solicitante_id, imovel_id, finalidade, solicitada_em, situacao
           )
           VALUES ($1, $2, $3, $4, clock_timestamp(), 'solicitada')`,
          [protocoloId, pessoaId, imovelId, finalidade],
        );
      }

      if (orgaoEncaminhamentoId) {
        await client.query(
          `INSERT INTO dc.encaminhamento (
             protocolo_id, orgao_id, responsavel_id, enviado_em, motivo, situacao
           )
           VALUES ($1, $2, $3, clock_timestamp(), 'Encaminhamento inicial na abertura do protocolo', 'enviado')`,
          [protocoloId, orgaoEncaminhamentoId, operator.id],
        );
      }

      return { id: protocoloId, numero: numeroProtocolo };
    },
  );
}

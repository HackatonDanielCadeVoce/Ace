import "server-only";
import type { PoolClient } from "pg";
import { withTransaction, withReadOnlyTransaction } from "./db-transaction";
import type { Operator } from "./operator-auth";
import { registryDefinition, locationFields, type RegistryKind } from "./registry-definitions";

const tables: Record<RegistryKind, string> = {
  eventos: "evento_desastre", fontes: "fonte_dados", depositos: "deposito",
  fornecedores: "fornecedor", materiais: "material", orgaos: "orgao", abrigos: "abrigo", tipos: "tipo_ocorrencia",
};
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export class RegistryError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
function authorize(operator: Operator) {
  if (operator.simulation || !operator.permissionCodes.includes("cadastro.gerenciar")) {
    throw new RegistryError("É necessário acesso real e a permissão cadastro.gerenciar.", 403);
  }
}
export async function readRegistry(operator: Operator, kind: RegistryKind, query: URLSearchParams) {
  authorize(operator);
  const definition = registryDefinition(kind);
  const page = Math.max(1, Math.min(100000, Number(query.get("page")) || 1));
  if (!Number.isInteger(page)) throw new RegistryError("Página inválida.");
  const search = (query.get("search") || "").trim().slice(0, 200);
  return withReadOnlyTransaction({ userId: operator.id }, async (client) => {
    const params: unknown[] = [`%${search.replace(/[\\%_]/g, "\\$&")}%`];
    const conditions = ["r.nome ILIKE $1"];
    if (definition.scoped) { params.push(operator.organizationId); conditions.push(`r.orgao_id=$${params.length}`); }
    const where = conditions.join(" AND ");
    const total = Number((await client.query(`SELECT count(*) FROM dc.${tables[kind]} r WHERE ${where}`, params)).rows[0].count);
    params.push(30, (page - 1) * 30);
    const columns = definition.fields.filter(f => f.type !== "types").map(f => `r.${f.key}`).join(",");
    const location = definition.location ? `, l.logradouro,l.numero,l.bairro,l.municipio,l.uf,
      public.ST_Y(l.ponto) AS latitude,public.ST_X(l.ponto) AS longitude` : "";
    const types = kind === "eventos" ? `,COALESCE((SELECT array_agg(et.tipo_ocorrencia_id) FROM dc.evento_tipo et WHERE et.evento_id=r.id),ARRAY[]::uuid[]) AS tipos` : "";
    const rows = await client.query(`SELECT r.id,${columns}${location}${types} FROM dc.${tables[kind]} r
      ${definition.location ? "JOIN dc.local l ON l.id=r.local_id" : ""}
      WHERE ${where} ORDER BY r.criado_em DESC,r.id LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
    const typeOptions = kind === "eventos" ? (await client.query("SELECT id,nome,ativo FROM dc.tipo_ocorrencia ORDER BY nome")).rows : [];
    return { items: rows.rows, total, page, pageSize: 30, typeOptions };
  });
}

function validate(kind: RegistryKind, payload: Record<string, unknown>) {
  const definition = registryDefinition(kind);
  const data: Record<string, unknown> = {};
  for (const field of [...definition.fields, ...(definition.location ? locationFields : [])]) {
    const raw = payload[field.key];
    if (field.type === "checkbox") {
      if (typeof raw !== "boolean") throw new RegistryError(`Informe ${field.label.toLowerCase()}.`);
      data[field.key] = raw; continue;
    }
    if (field.type === "types") {
      if (!Array.isArray(raw) || raw.length < 1 || raw.length > 100 || raw.some(id => typeof id !== "string" || !uuid.test(id))) {
        throw new RegistryError("Selecione ao menos um tipo de desastre.");
      }
      data[field.key] = [...new Set(raw)]; continue;
    }
    if (raw !== undefined && raw !== null && typeof raw !== "string" && typeof raw !== "number") throw new RegistryError(`Valor inválido: ${field.label}.`);
    const value = String(raw ?? "").trim();
    if (!value) {
      if (field.required) throw new RegistryError(`Preencha ${field.label.toLowerCase()}.`);
      data[field.key] = null; continue;
    }
    if (value.length > (field.type === "textarea" ? 5000 : 500)) throw new RegistryError(`${field.label}: texto muito longo.`);
    if (field.type === "number") {
      const number = Number(value);
      if (!Number.isFinite(number) || number < (field.min ?? -Infinity) || number > (field.max ?? Infinity)
        || (field.key === "capacidade_cadastrada" && !Number.isInteger(number))) throw new RegistryError(`${field.label}: número inválido.`);
      data[field.key] = number;
    } else if (field.type === "datetime-local") {
      if (!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(value) || !Number.isFinite(Date.parse(value))) throw new RegistryError(`${field.label}: data inválida.`);
      data[field.key] = new Date(value).toISOString();
    } else {
      if (field.options && !field.options.includes(value)) throw new RegistryError(`${field.label}: opção inválida.`);
      data[field.key] = value;
    }
  }
  if (kind === "eventos" && data.fim && Date.parse(String(data.fim)) < Date.parse(String(data.inicio))) throw new RegistryError("O fim deve ser igual ou posterior ao início.");
  if (definition.location) {
    if (!/^[A-Z]{2}$/.test(String(data.uf))) throw new RegistryError("Informe a UF com duas letras maiúsculas.");
    if ((data.latitude === null) !== (data.longitude === null)) throw new RegistryError("Preencha latitude e longitude juntas.");
  }
  return data;
}
async function createLocation(client: PoolClient, data: Record<string, unknown>) {
  // Um novo endereço por versão evita alterar locais compartilhados com outros registros.
  return (await client.query(`INSERT INTO dc.local(logradouro,numero,bairro,municipio,uf,ponto,origem)
    VALUES($1,$2,$3,$4,$5,CASE WHEN $6::float8 IS NULL THEN NULL ELSE public.ST_SetSRID(public.ST_MakePoint($7::float8,$6::float8),4326) END,'cadastro_operacional') RETURNING id`,
  [data.logradouro, data.numero, data.bairro, data.municipio, data.uf, data.latitude, data.longitude])).rows[0].id as string;
}
export async function saveRegistry(operator: Operator, kind: RegistryKind, payload: unknown) {
  authorize(operator);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new RegistryError("Dados inválidos.");
  const input = payload as Record<string, unknown>;
  const id = input.id;
  if (id !== undefined && (typeof id !== "string" || !uuid.test(id))) throw new RegistryError("Identificador inválido.");
  const reason = typeof input.motivo === "string" ? input.motivo.trim() : "";
  if (id && (reason.length < 5 || reason.length > 500)) throw new RegistryError("Informe um motivo de alteração entre 5 e 500 caracteres.");
  const definition = registryDefinition(kind);
  const data = validate(kind, input);
  if (kind === "orgaos" && id === operator.organizationId && data.ativo === false) {
    throw new RegistryError("Não é possível desativar o órgão da sua própria sessão.");
  }
  return withTransaction({ userId: operator.id, reason: reason || "Inclusão em cadastro operacional" }, async client => {
    if (id) {
      const params = definition.scoped ? [id, operator.organizationId] : [id];
      const found = await client.query(`SELECT id FROM dc.${tables[kind]} WHERE id=$1 ${definition.scoped ? "AND orgao_id=$2" : ""} FOR UPDATE`, params);
      if (!found.rowCount) throw new RegistryError("Cadastro não encontrado para o seu órgão.", 404);
      if (kind === "materiais") {
        const historical = await client.query(`SELECT 1 FROM dc.material m WHERE m.id=$1 AND m.unidade<>$2
          AND (EXISTS(SELECT 1 FROM dc.item_movimentacao WHERE material_id=m.id) OR EXISTS(SELECT 1 FROM dc.item_entrega WHERE material_id=m.id))`, [id, data.unidade]);
        if (historical.rowCount) throw new RegistryError("A unidade de um material com movimentos ou entregas não pode ser alterada. Cadastre outro material.");
      }
    }
    const columns = definition.fields.filter(f => f.type !== "types").map(f => f.key);
    const values = columns.map(key => data[key]);
    if (definition.scoped && !id) { columns.push("orgao_id"); values.push(operator.organizationId); }
    if (definition.location) { columns.push("local_id"); values.push(await createLocation(client, data)); }
    let saved: string;
    if (id) {
      values.push(id);
      const result = await client.query(`UPDATE dc.${tables[kind]} SET ${columns.map((key, i) => `${key}=$${i + 1}`).join(",")} WHERE id=$${values.length} RETURNING id`, values);
      saved = result.rows[0].id;
    } else {
      saved = (await client.query(`INSERT INTO dc.${tables[kind]}(${columns.join(",")}) VALUES(${values.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`, values)).rows[0].id;
    }
    if (kind === "eventos") {
      const selected = data.tipos as string[];
      // Tipos inativos já vinculados podem ser preservados; novos vínculos exigem tipo ativo.
      const valid = await client.query(`SELECT t.id FROM dc.tipo_ocorrencia t WHERE t.id=ANY($1::uuid[])
        AND (t.ativo OR EXISTS(SELECT 1 FROM dc.evento_tipo et WHERE et.evento_id=$2 AND et.tipo_ocorrencia_id=t.id)) FOR SHARE`, [selected, saved]);
      if (valid.rowCount !== selected.length) throw new RegistryError("Um dos tipos selecionados não existe ou está inativo.");
      await client.query("DELETE FROM dc.evento_tipo WHERE evento_id=$1 AND NOT(tipo_ocorrencia_id=ANY($2::uuid[]))", [saved, selected]);
      await client.query("INSERT INTO dc.evento_tipo(evento_id,tipo_ocorrencia_id) SELECT $1,unnest($2::uuid[]) ON CONFLICT(evento_id,tipo_ocorrencia_id) DO NOTHING", [saved, selected]);
    }
    return { id: saved };
  });
}

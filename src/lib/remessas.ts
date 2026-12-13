import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual, createCipheriv } from "node:crypto";
import type { PoolClient } from "pg";
import type { Operator } from "./operator-auth";
import { withTransaction, withReadOnlyTransaction } from "./db-transaction";
import { ensureScopedProtocol } from "./resource-operations";

export class RemessaError extends Error { constructor(message: string, public status = 400) { super(message); } }
export type RemessaSession = { id: string; papel: "executor" | "cidadao"; nonce: string; versao: string; exp: number };
const uuid = /^[a-f0-9-]{36}$/i;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const code = () => randomBytes(12).toString("hex").toUpperCase();
function secret() { if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET obrigatório."); return process.env.AUTH_SECRET; }
export function signRemessa(session: RemessaSession) {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${payload}.${createHmac("sha256", secret()).update(payload).digest("base64url")}`;
}
export function verifyRemessa(value: string | undefined, papel: string): RemessaSession | null {
  try {
    const [payload, signature] = (value || "").split(".");
    const expected = createHmac("sha256", secret()).update(payload).digest();
    const actual = Buffer.from(signature || "", "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(expected, actual)) return null;
    const result = JSON.parse(Buffer.from(payload, "base64url").toString());
    return result.papel === papel && uuid.test(result.id) && typeof result.nonce === "string" && result.exp > Date.now() ? result : null;
  } catch { return null; }
}
function encrypt(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", createHash("sha256").update(secret()).digest(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map(b => b.toString("base64url")).join(".");
}
function text(input: unknown, min: number, max = 1000) {
  if (typeof input !== "string" || input.trim().length < min || input.trim().length > max) throw new RemessaError("Confira os campos obrigatórios e o tamanho do texto.");
  return input.trim();
}
function phone(input: unknown) {
  const value = text(input, 10, 30).replace(/\D/g, "");
  if (!/^55\d{10,11}$/.test(value)) throw new RemessaError("Informe WhatsApp com código do Brasil (55), DDD e número.");
  return value;
}
function permission(op: Operator) {
  if (op.simulation || !op.permissionCodes.includes("entrega.gerenciar")) throw new RemessaError("Acesso real e permissão de entregas necessários.", 403);
}
async function event(client: PoolClient, row: Record<string, string>, etapa: string, descricao: string, ator: string, messages?: { worker: string; citizen: string }) {
  const result = await client.query("INSERT INTO dc.remessa_evento(remessa_id,etapa,descricao,ator) VALUES($1,$2,$3,$4) RETURNING id", [row.id, etapa, descricao, ator]);
  for (const [role, destination] of [["worker", row.telefone_trabalhador], ["citizen", row.telefone_cidadao]] as const) {
    const message = messages ? messages[role] : `Defesa Civil de Pelotas: sua entrega está na etapa ${etapa.replaceAll("_", " ")}. ${descricao}`;
    await client.query("INSERT INTO dc.notificacao_whatsapp(evento_id,destinatario,conteudo_cifrado,papel) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING", [result.rows[0].id, destination, encrypt({ to: destination, message }), role]);
  }
}
export async function adminRemessas(op: Operator) {
  permission(op);
  return withReadOnlyTransaction({ userId: op.id }, async client => {
    const rows = await client.query(`SELECT r.id,r.entrega_id,r.estado,r.orientacoes,r.expira_em,r.atualizado_em,p.numero,
      (SELECT json_agg(json_build_object('etapa',e.etapa,'descricao',e.descricao,'criado_em',e.criado_em) ORDER BY e.criado_em) FROM dc.remessa_evento e WHERE e.remessa_id=r.id) AS eventos,
      (SELECT count(*) FROM dc.notificacao_whatsapp n JOIN dc.remessa_evento e ON e.id=n.evento_id WHERE e.remessa_id=r.id AND n.enviada_em IS NULL) AS notificacoes_pendentes
      FROM dc.remessa r JOIN dc.entrega d ON d.id=r.entrega_id JOIN dc.protocolo p ON p.id=d.protocolo_id WHERE r.orgao_id=$1 ORDER BY r.criado_em DESC LIMIT 100`, [op.organizationId]);
    return { items: rows.rows, whatsappConfigured: !!(process.env.WHATSAPP_DISPATCH_URL && process.env.WHATSAPP_DISPATCH_TOKEN) };
  });
}
export async function releaseRemessa(op: Operator, input: Record<string, unknown>) {
  permission(op);
  const delivery = text(input.entregaId, 36, 36), deposit = text(input.depositoId, 36, 36), recipient = text(input.recebedorId, 36, 36);
  if (![delivery, deposit, recipient].every(id => uuid.test(id))) throw new RemessaError("Identificador inválido.");
  const workerPhone = phone(input.telefoneTrabalhador), citizenPhone = phone(input.telefoneCidadao);
  const instructions = typeof input.orientacoes === "string" ? input.orientacoes.trim().slice(0, 2000) : "";
  const workerCode = code(), citizenCode = code();
  return withTransaction({ userId: op.id, reason: "Liberação de remessa com reserva de materiais" }, async client => {
    await client.query("SELECT pg_advisory_xact_lock(742901,2)");
    const found = await client.query("SELECT * FROM dc.entrega WHERE id=$1 FOR UPDATE", [delivery]);
    const d = found.rows[0];
    if (!d || d.situacao !== "planejada") throw new RemessaError("Selecione uma entrega planejada.", 409);
    await ensureScopedProtocol(client, op, d.protocolo_id, true);
    if (!(await client.query("SELECT 1 FROM dc.deposito WHERE id=$1 AND orgao_id=$2 AND ativo", [deposit, op.organizationId])).rowCount) throw new RemessaError("Depósito indisponível.");
    if (!(await client.query(`SELECT 1 FROM dc.familia_ocorrencia f JOIN dc.membro_familia m ON m.familia_id=f.familia_id WHERE f.id=$1 AND m.pessoa_id=$2 AND m.inicio<=CURRENT_DATE AND (m.fim IS NULL OR m.fim>CURRENT_DATE)`, [d.familia_ocorrencia_id, recipient])).rowCount) throw new RemessaError("Selecione um recebedor da família da entrega.");
    const items = await client.query("SELECT i.* FROM dc.item_entrega i JOIN dc.material m ON m.id=i.material_id AND m.ativo WHERE i.entrega_id=$1 FOR UPDATE OF i", [delivery]);
    const count = Number((await client.query("SELECT count(*) FROM dc.item_entrega WHERE entrega_id=$1", [delivery])).rows[0].count);
    if (!count || count !== items.rowCount) throw new RemessaError("A entrega precisa ter materiais ativos.");
    const row = (await client.query(`INSERT INTO dc.remessa(entrega_id,orgao_id,criado_por,deposito_id,recebedor_id,codigo_hash,acompanhamento_hash,telefone_trabalhador,telefone_cidadao,orientacoes)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [delivery, op.organizationId, op.id, deposit, recipient, hash(workerCode), hash(citizenCode), workerPhone, citizenPhone, instructions])).rows[0];
    for (const item of items.rows) await client.query("INSERT INTO dc.remessa_item(remessa_id,material_id,quantidade) VALUES($1,$2,$3)", [row.id, item.material_id, item.quantidade_planejada]);
    const mobile = process.env.MOBILE_APP_URL || "http://127.0.0.1:5173";
    await event(client, row, "liberada", "Remessa liberada; materiais reservados.", `administrador:${op.id}`, {
      worker: `Defesa Civil de Pelotas: uma entrega foi liberada. Entre em ${mobile}/#/remessa e informe o código ${workerCode}. Não compartilhe este código.`,
      citizen: `Defesa Civil de Pelotas: sua entrega foi preparada. Acompanhe em ${mobile}/#/pedidos com o código ${citizenCode}. Este código é pessoal.`,
    });
    return { id: row.id, codigo: workerCode, acompanhamento: citizenCode };
  });
}
export async function openRemessa(rawCode: unknown, papel: "executor" | "cidadao") {
  const normalized = typeof rawCode === "string" ? rawCode.replace(/[\s-]/g, "").toUpperCase() : "";
  // Limite global persistente, inclusive para códigos inventados; não confia em cabeçalhos de IP.
  const result = await withTransaction({}, async client => {
    const limit = (await client.query(`INSERT INTO dc.remessa_tentativa(chave,tentativas) VALUES('global',1) ON CONFLICT(chave) DO UPDATE SET tentativas=CASE WHEN remessa_tentativa.inicio<now()-interval '1 minute' THEN 1 ELSE remessa_tentativa.tentativas+1 END,inicio=CASE WHEN remessa_tentativa.inicio<now()-interval '1 minute' THEN now() ELSE remessa_tentativa.inicio END RETURNING tentativas`)).rows[0];
    if (limit.tentativas > 120) return { limited: true };
    if (!/^[A-F0-9]{24}$/.test(normalized)) return {};
    const column = papel === "executor" ? "codigo_hash" : "acompanhamento_hash";
    const row = (await client.query(`SELECT id,acesso_versao FROM dc.remessa WHERE ${column}=$1 AND expira_em>now() ${papel === "executor" ? "AND estado IN ('liberada','em_transporte')" : ""}`, [hash(normalized)])).rows[0];
    return row ? { id: row.id as string, versao: row.acesso_versao as string } : {};
  });
  if ("limited" in result) throw new RemessaError("Muitas tentativas. Aguarde um minuto.", 429);
  if (!("id" in result)) throw new RemessaError("Código inválido, expirado ou já utilizado.", 401);
  return { id: result.id!, papel, versao: result.versao!, nonce: randomBytes(24).toString("hex"), exp: Date.now() + 24 * 3600 * 1000 } satisfies RemessaSession;
}
async function sessionRow(client: PoolClient, session: RemessaSession, lock = false) {
  const row = (await client.query(`SELECT * FROM dc.remessa WHERE id=$1 ${lock ? "FOR UPDATE" : ""}`, [session.id])).rows[0];
  if (!row || row.acesso_versao !== session.versao || session.exp < Date.now() || new Date(row.expira_em).getTime() < Date.now()) throw new RemessaError("Acesso expirado. Solicite um novo código.", 401);
  if (session.papel === "executor" && row.sessao_hash && row.sessao_hash !== hash(session.nonce)) throw new RemessaError("Remessa assumida em outro aparelho.", 403);
  if (session.papel === "executor" && !row.sessao_hash && !row.codigo_hash) throw new RemessaError("Acesso encerrado.", 403);
  return row;
}
export async function readRemessa(session: RemessaSession) {
  return withReadOnlyTransaction({}, async client => {
    const row = await sessionRow(client, session);
    const info = (await client.query(`SELECT p.numero,d.prevista_em,l.logradouro,l.numero AS endereco_numero,l.bairro,l.municipio,l.complemento,
      pessoa.nome AS recebedor,dep.nome AS deposito FROM dc.entrega d JOIN dc.protocolo p ON p.id=d.protocolo_id
      JOIN dc.ocorrencia o ON o.id=p.ocorrencia_id JOIN dc.local l ON l.id=o.local_id
      JOIN dc.pessoa pessoa ON pessoa.id=$2 JOIN dc.deposito dep ON dep.id=$3 WHERE d.id=$1`, [row.entrega_id, row.recebedor_id, row.deposito_id])).rows[0];
    const items = (await client.query("SELECT m.nome,m.unidade,i.quantidade::text FROM dc.remessa_item i JOIN dc.material m ON m.id=i.material_id WHERE i.remessa_id=$1 ORDER BY m.nome", [row.id])).rows;
    const events = (await client.query("SELECT etapa,descricao,criado_em FROM dc.remessa_evento WHERE remessa_id=$1 AND ($2::boolean OR etapa<>'observacao_interna') ORDER BY criado_em,id", [row.id, session.papel === "executor"])).rows;
    return { id: row.id, estado: row.estado, podeAssumir: session.papel === "executor" && !row.sessao_hash, protocolo: info.numero, previstaEm: info.prevista_em, itens: items, eventos: events,
      ...(session.papel === "executor" ? { orientacoes: row.orientacoes, recebedor: info.recebedor, deposito: info.deposito, endereco: [info.logradouro, info.endereco_numero, info.complemento, info.bairro, info.municipio].filter(Boolean).join(", ") } : {}) };
  });
}
export async function executeRemessa(session: RemessaSession, input: Record<string, unknown>) {
  if (session.papel !== "executor") throw new RemessaError("Acompanhamento permite somente consulta.", 403);
  return withTransaction({ reason: "Execução temporária de remessa" }, async client => {
    await client.query("SELECT pg_advisory_xact_lock(742901,2)");
    const row = await sessionRow(client, session, true);
    const action = input.action;
    const actor = `executor:${hash(session.nonce).slice(0, 24)}`;
    if (action !== "assumir" && row.sessao_hash !== hash(session.nonce)) throw new RemessaError("Assuma a remessa antes de continuar.", 403);
    if (action === "assumir") {
      if (row.estado === "assumida" && row.sessao_hash === hash(session.nonce)) return;
      if (!row.codigo_hash || !["liberada", "em_transporte"].includes(row.estado)) throw new RemessaError("Remessa indisponível para assumir.", 409);
      await client.query("UPDATE dc.remessa SET estado=CASE WHEN movimento_saida_id IS NULL THEN 'assumida' ELSE 'em_transporte' END,sessao_hash=$2,codigo_hash=NULL,atualizado_em=now() WHERE id=$1", [row.id, hash(session.nonce)]);
      await event(client, row, "assumida", "O responsável assumiu a remessa.", actor);
    } else if (action === "retirar") {
      if (row.estado === "em_transporte") return;
      if (row.estado !== "assumida") throw new RemessaError("Assuma a remessa antes de retirar os materiais.", 409);
      if (!(await client.query("SELECT 1 FROM dc.deposito WHERE id=$1 AND ativo", [row.deposito_id])).rowCount) throw new RemessaError("Depósito inativo. Contate a Defesa Civil.", 409);
      const movement = (await client.query(`INSERT INTO dc.movimentacao_estoque(tipo,origem_deposito_id,responsavel_id,efetivada_em,motivo) VALUES('saida',$1,$2,now(),$3) RETURNING id`, [row.deposito_id, row.criado_por, `Retirada da remessa ${row.id}; ${actor}`])).rows[0].id;
      await client.query("INSERT INTO dc.item_movimentacao(movimentacao_id,material_id,quantidade) SELECT $1,material_id,quantidade FROM dc.remessa_item WHERE remessa_id=$2", [movement, row.id]);
      await client.query("UPDATE dc.remessa SET estado='em_transporte',movimento_saida_id=$2,atualizado_em=now() WHERE id=$1", [row.id, movement]);
      await event(client, row, "em_transporte", "Materiais retirados do depósito. Entrega a caminho.", actor);
    } else if (action === "concluir") {
      if (row.estado === "entregue") return;
      if (row.estado !== "em_transporte") throw new RemessaError("Confirme a retirada antes de concluir.", 409);
      if (input.confirmacao !== true) throw new RemessaError("Confirme o recebimento dos materiais.");
      const proof = text(input.comprovante, 5, 1000);
      await client.query("SELECT set_config('app.remessa_operacao','concluir',true)");
      const delivery = (await client.query("SELECT * FROM dc.entrega WHERE id=$1 FOR UPDATE", [row.entrega_id])).rows[0];
      await client.query("UPDATE dc.remessa SET estado='entregue',comprovante=$2,atualizado_em=now() WHERE id=$1", [row.id, proof]);
      await client.query("UPDATE dc.item_entrega i SET quantidade_entregue=r.quantidade FROM dc.remessa_item r WHERE r.remessa_id=$1 AND i.entrega_id=$2 AND i.material_id=r.material_id", [row.id, row.entrega_id]);
      await client.query(`INSERT INTO dc.pessoa_ocorrencia(pessoa_id,ocorrencia_id,papel,registrado_em,origem) SELECT $1,ocorrencia_id,'recebedor',now(),'remessa' FROM dc.protocolo WHERE id=$2 ON CONFLICT DO NOTHING`, [row.recebedor_id, delivery.protocolo_id]);
      await client.query(`UPDATE dc.entrega SET situacao='realizada',realizada_em=now(),responsavel_id=$2,recebedor_id=$3,movimentacao_saida_id=$4,confirmacao_remessa_id=$5 WHERE id=$1`, [row.entrega_id, row.criado_por, row.recebedor_id, row.movimento_saida_id, row.id]);
      await event(client, row, "entregue", "Entrega concluída com confirmação de recebimento.", actor);
    } else if (action === "problema") {
      if (!["assumida", "em_transporte"].includes(row.estado)) throw new RemessaError("Esta remessa não está em execução.", 409);
      const description = text(input.descricao, 5, 1000);
      // Detalhes ficam no histórico restrito; o cidadão recebe somente informação de andamento.
      await event(client, row, "problema", "Dificuldade na entrega. A Defesa Civil foi informada.", actor);
      await client.query("INSERT INTO dc.remessa_evento(remessa_id,etapa,descricao,ator) VALUES($1,'observacao_interna',$2,$3)", [row.id, description, actor]);
    } else throw new RemessaError("Ação inválida.");
  });
}
export async function manageRemessa(op: Operator, input: Record<string, unknown>) {
  permission(op);
  const id = text(input.id, 36, 36), reason = text(input.motivo, 5, 1000);
  if (!uuid.test(id)) throw new RemessaError("Identificador inválido.");
  return withTransaction({ userId: op.id, reason }, async client => {
    await client.query("SELECT pg_advisory_xact_lock(742901,2)");
    const row = (await client.query("SELECT * FROM dc.remessa WHERE id=$1 AND orgao_id=$2 FOR UPDATE", [id, op.organizationId])).rows[0];
    if (!row) throw new RemessaError("Remessa não encontrada.", 404);
    if (input.action === "cancelar") {
      if (!["liberada", "assumida"].includes(row.estado)) throw new RemessaError("Materiais em transporte devem ser devolvidos ao depósito antes do encerramento.", 409);
      await client.query("UPDATE dc.remessa SET estado='cancelada',codigo_hash=NULL,sessao_hash=NULL,atualizado_em=now() WHERE id=$1", [id]);
      await client.query("UPDATE dc.entrega SET situacao='cancelada',motivo_cancelamento=$2 WHERE id=$1", [row.entrega_id, reason]);
      await event(client, row, "cancelada", "Entrega cancelada pela Defesa Civil.", `administrador:${op.id}`);
      return {};
    }
    if (input.action === "devolver") {
      if (row.estado !== "em_transporte") throw new RemessaError("Somente remessas em transporte podem ser devolvidas.", 409);
      const movement = (await client.query(`INSERT INTO dc.movimentacao_estoque(tipo,destino_deposito_id,responsavel_id,efetivada_em,motivo,compensa_id) VALUES('ajuste_entrada',$1,$2,now(),$3,$4) RETURNING id`, [row.deposito_id, op.id, reason, row.movimento_saida_id])).rows[0].id;
      await client.query("INSERT INTO dc.item_movimentacao(movimentacao_id,material_id,quantidade) SELECT $1,material_id,quantidade FROM dc.remessa_item WHERE remessa_id=$2", [movement, id]);
      await client.query("UPDATE dc.remessa SET estado='devolvida',codigo_hash=NULL,sessao_hash=NULL,atualizado_em=now() WHERE id=$1", [id]);
      await client.query("UPDATE dc.entrega SET situacao='cancelada',motivo_cancelamento=$2 WHERE id=$1", [row.entrega_id, reason]);
      await event(client, row, "devolvida", "Materiais devolvidos ao depósito; remessa encerrada.", `administrador:${op.id}`);
      return {};
    }
    if (input.action === "reemitir") {
      if (!["liberada", "assumida", "em_transporte"].includes(row.estado)) throw new RemessaError("Remessa encerrada.", 409);
      const newCode = code(), tracking = code();
      const replacementPhone = input.telefoneTrabalhador ? phone(input.telefoneTrabalhador) : row.telefone_trabalhador;
      // Reemissão troca também o executor. Mantém a saída física se já estiver em transporte.
      await client.query("UPDATE dc.remessa SET acesso_versao=gen_random_uuid(),codigo_hash=$2,acompanhamento_hash=$3,telefone_trabalhador=$4,sessao_hash=NULL,expira_em=now()+interval '7 days',estado=CASE WHEN movimento_saida_id IS NULL THEN 'liberada' ELSE 'em_transporte' END,atualizado_em=now() WHERE id=$1", [id, hash(newCode), hash(tracking), replacementPhone]);
      row.telefone_trabalhador = replacementPhone;
      await event(client, row, "acesso_renovado", "Acesso renovado pela Defesa Civil.", `administrador:${op.id}`, {
        worker: `Defesa Civil: novo código da remessa: ${newCode}. Acesse ${(process.env.MOBILE_APP_URL || "http://127.0.0.1:5173")}/#/remessa.`,
        citizen: `Defesa Civil: novo código para acompanhar sua entrega: ${tracking}. Acesse ${(process.env.MOBILE_APP_URL || "http://127.0.0.1:5173")}/#/pedidos.`,
      });
      return { codigo: newCode, acompanhamento: tracking };
    }
    throw new RemessaError("Ação inválida.");
  });
}

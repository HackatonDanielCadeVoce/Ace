import { NextResponse } from "next/server";
import { getPostgresPool } from "./db";
import type { PoolClient } from "pg";

const unavailable = () => NextResponse.json({ error: "Configure DATABASE_URL e as migrações do banco para usar o estoque." }, { status: 503 });
// A aplicação ainda não tem autenticação. Escrita restrita ao desenvolvimento local.
function permitted(request: Request) {
  const host = request.headers.get("host") || "";
  const origin = request.headers.get("origin");
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) return false;
  try { return !origin || (new URL(origin).host === host && new URL(origin).protocol === "http:"); } catch { return false; }
}
export async function readStock(request: Request) {
  if (!permitted(request)) return NextResponse.json({ error: "Estoque disponível apenas no desenvolvimento local até a autenticação ser integrada." }, { status: 403 });
  if (!process.env.DATABASE_URL) return unavailable();
  try {
    const db = getPostgresPool();
    const [materials, deposits, users, families, people, files, deliveries] = await Promise.all([
      db.query(`SELECT m.id,m.codigo,m.nome,m.unidade,m.fracionavel,d.id AS deposito_id,d.nome AS deposito,coalesce(s.saldo,0)::text AS saldo FROM dc.material m CROSS JOIN dc.deposito d LEFT JOIN dc.saldo_estoque s ON s.material_id=m.id AND s.deposito_id=d.id WHERE m.ativo AND d.ativo ORDER BY m.nome,d.nome`),
      db.query(`SELECT id,nome FROM dc.deposito WHERE ativo ORDER BY nome`),
      db.query(`SELECT id,nome_exibicao AS nome FROM dc.usuario_interno WHERE ativo ORDER BY nome`),
      db.query(`SELECT f.id,p.id AS protocolo_id,p.numero,coalesce(pe.nome,'Família sem responsável') AS nome FROM dc.familia_ocorrencia f JOIN dc.protocolo p ON p.ocorrencia_id=f.ocorrencia_id JOIN dc.familia fa ON fa.id=f.familia_id LEFT JOIN dc.pessoa pe ON pe.id=fa.responsavel_id WHERE p.situacao NOT IN ('encerrado','cancelado') ORDER BY p.numero,pe.nome`),
      db.query(`SELECT id,nome FROM dc.pessoa ORDER BY nome`),
      db.query(`SELECT id,nome_original AS nome FROM dc.arquivo WHERE situacao='disponivel' ORDER BY recebido_em DESC LIMIT 100`),
      db.query(`SELECT e.id,p.numero,pe.nome AS recebedor,e.realizada_em,m.nome AS material,m.unidade,i.quantidade_entregue::text AS quantidade FROM dc.entrega e JOIN dc.protocolo p ON p.id=e.protocolo_id JOIN dc.pessoa pe ON pe.id=e.recebedor_id JOIN dc.item_entrega i ON i.entrega_id=e.id JOIN dc.material m ON m.id=i.material_id WHERE e.situacao='realizada' ORDER BY e.realizada_em DESC LIMIT 50`),
    ]);
    return NextResponse.json({ materials: materials.rows, deposits: deposits.rows, users: users.rows, families: families.rows, people: people.rows, files: files.rows, deliveries: deliveries.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error("Estoque indisponível", error); return unavailable(); }
}
const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const text = (v: unknown, max = 120): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const quantity = (v: unknown): v is string => typeof v === "string" && /^(?:0|[1-9]\d{0,11})(?:\.\d{1,3})?$/.test(v) && Number(v) > 0;
export async function writeStock(request: Request, allowedActions: readonly string[]) {
  if (!permitted(request)) return NextResponse.json({ error: "Operação indisponível sem autenticação." }, { status: 403 });
  if (!process.env.DATABASE_URL) return unavailable();
  let data: Record<string, unknown>;
  try { data = await request.json(); if (!data || typeof data !== "object" || Array.isArray(data)) throw Error(); } catch { return NextResponse.json({ error: "Dados inválidos." }, { status: 400 }); }
  const action = data.action;
  if (!allowedActions.includes(String(action)) || (action === 'material' && (!text(data.codigo,50) || !text(data.nome) || !text(data.unidade,30) || typeof data.fracionavel !== 'boolean')) || (action !== 'material' && (!uuid(data.usuario) || !uuid(data.deposito) || !uuid(data.material) || !quantity(data.quantidade))) || (action === 'entrega' && (!uuid(data.protocolo) || !uuid(data.familia) || !uuid(data.recebedor) || !uuid(data.comprovante)))) return NextResponse.json({ error: "Preencha os campos com valores válidos." }, { status: 400 });
  let client: PoolClient | undefined;
  try {
    client = await getPostgresPool().connect();
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    if (action === 'material') {
      await client.query('INSERT INTO dc.material(codigo,nome,unidade,fracionavel) VALUES($1,$2,$3,$4)', [(data.codigo as string).trim(),(data.nome as string).trim(),(data.unidade as string).trim(),data.fracionavel]);
    } else {
      const user = await client.query('SELECT id FROM dc.usuario_interno WHERE id=$1 AND ativo', [data.usuario]);
      if (!user.rowCount) throw new Error('Responsável inválido.');
      await client.query("SELECT set_config('app.usuario_id',$1,true)", [data.usuario]);
      const movement = await client.query(`INSERT INTO dc.movimentacao_estoque(tipo,origem_deposito_id,destino_deposito_id,responsavel_id,efetivada_em,motivo) VALUES($1,$2,$3,$4,clock_timestamp(),$5) RETURNING id`, [action === 'entrada' ? 'entrada' : 'saida', action === 'entrega' ? data.deposito : null, action === 'entrada' ? data.deposito : null, data.usuario, action === 'entrada' ? 'Entrada de material' : 'Entrega de material']);
      await client.query('INSERT INTO dc.item_movimentacao(movimentacao_id,material_id,quantidade) VALUES($1,$2,$3)', [movement.rows[0].id,data.material,data.quantidade]);
      if (action === 'entrega') {
        const match = await client.query('SELECT p.ocorrencia_id FROM dc.protocolo p JOIN dc.familia_ocorrencia f ON f.ocorrencia_id=p.ocorrencia_id WHERE p.id=$1 AND f.id=$2 AND p.situacao NOT IN (\'encerrado\',\'cancelado\')', [data.protocolo,data.familia]);
        if (!match.rowCount) throw new Error('Protocolo e família incompatíveis ou encerrados.');
        await client.query(`INSERT INTO dc.pessoa_ocorrencia(pessoa_id,ocorrencia_id,papel,registrado_em,origem) VALUES($1,$2,'recebedor',clock_timestamp(),'estoque') ON CONFLICT(pessoa_id,ocorrencia_id,papel) DO NOTHING`,[data.recebedor,match.rows[0].ocorrencia_id]);
        const delivery = await client.query(`INSERT INTO dc.entrega(protocolo_id,familia_ocorrencia_id,situacao,realizada_em,responsavel_id,recebedor_id,comprovante_id,movimentacao_saida_id) VALUES($1,$2,'realizada',clock_timestamp(),$3,$4,$5,$6) RETURNING id`,[data.protocolo,data.familia,data.usuario,data.recebedor,data.comprovante,movement.rows[0].id]);
        await client.query('INSERT INTO dc.item_entrega(entrega_id,material_id,quantidade_planejada,quantidade_entregue) VALUES($1,$2,$3,$3)',[delivery.rows[0].id,data.material,data.quantidade]);
      }
    }
    await client.query('COMMIT');
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    const message = error instanceof Error ? error.message : '';
    if (message.includes('Saldo de estoque insuficiente')) return NextResponse.json({ error: 'Saldo insuficiente para esta entrega.' }, { status: 409 });
    if (message.includes('fracionada')) return NextResponse.json({ error: 'Este material aceita somente quantidades inteiras.' }, { status: 400 });
    if (message.includes('duplicate key')) return NextResponse.json({ error: 'Já existe um material com este código.' }, { status: 409 });
    if (message.includes('incompatíveis') || message.includes('inválido')) return NextResponse.json({ error: message }, { status: 400 });
    console.error('Falha ao registrar estoque', error); return NextResponse.json({ error: 'Não foi possível concluir a operação. Confira os dados e tente novamente.' }, { status: 500 });
  } finally { client?.release(); }
}

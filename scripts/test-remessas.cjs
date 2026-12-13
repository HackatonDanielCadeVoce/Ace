/* eslint-disable @typescript-eslint/no-require-imports -- O executor CommonJS instala o carregador TypeScript antes de importar os serviços. */
// Somente banco descartável: execute com TEST_DATABASE_URL apontando para nexo_test_remessas_*.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { Pool } = require('pg');
const root = path.resolve(__dirname, '..');
const database = process.env.TEST_DATABASE_URL;
if (!database || !/^\/nexo_test_remessas_[a-z0-9_]+$/.test(new URL(database).pathname)) throw new Error('Use um banco descartável nexo_test_remessas_*.');
process.env.DATABASE_URL = database;
process.env.AUTH_SECRET ||= randomUUID() + randomUUID();
const originalLoad = Module._load;
Module._load = function(id, parent, main) {
  if (id === 'server-only') return {};
  if (id.startsWith('@/')) id = path.join(root, 'src', id.slice(2));
  return originalLoad.call(this, id, parent, main);
};
require.extensions['.ts'] = function(mod, filename) {
  mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText, filename);
};
const { releaseRemessa, openRemessa, executeRemessa, readRemessa, manageRemessa, signRemessa, verifyRemessa } = require('../src/lib/remessas.ts');
const { getStockOperationsData } = require('../src/lib/resource-operations.ts');
const pool = new Pool({ connectionString: database });
async function run() {
  const client = await pool.connect();
  let op, familyOccurrence, protocol, recipient, deposit, material;
  try {
    await client.query('BEGIN');
    const org = (await client.query("INSERT INTO dc.orgao(nome,tipo) VALUES('Teste remessas','municipal') RETURNING id")).rows[0].id;
    const user = (await client.query("INSERT INTO dc.usuario_interno(orgao_id,identificador_autenticacao,nome_exibicao) VALUES($1,$2,'Operador de teste') RETURNING id", [org, randomUUID()])).rows[0].id;
    op = { id: user, organizationId: org, permissionCodes: ['estoque.gerenciar', 'entrega.gerenciar'] };
    const local = (await client.query("INSERT INTO dc.local(municipio,uf,logradouro,origem) VALUES('Pelotas','RS','Rua do teste','teste') RETURNING id")).rows[0].id;
    recipient = (await client.query("INSERT INTO dc.pessoa(nome) VALUES('Recebedor de teste') RETURNING id")).rows[0].id;
    const family = (await client.query('INSERT INTO dc.familia(responsavel_id,cadastrada_em) VALUES($1,now()) RETURNING id', [recipient])).rows[0].id;
    await client.query("INSERT INTO dc.membro_familia(familia_id,pessoa_id,parentesco,inicio) VALUES($1,$2,'responsavel','2020-01-01')", [family, recipient]);
    const event = (await client.query("INSERT INTO dc.evento_desastre(nome,inicio) VALUES('Evento de teste',now()) RETURNING id")).rows[0].id;
    const type = (await client.query("SELECT id FROM dc.tipo_ocorrencia WHERE codigo='enchente'")).rows[0].id;
    const occurrence = (await client.query("INSERT INTO dc.ocorrencia(classificacao,tipo_ocorrencia_id,evento_id,local_id,recebido_em,descricao) VALUES('natural',$1,$2,$3,now(),'Teste') RETURNING id", [type, event, local])).rows[0].id;
    protocol = (await client.query("INSERT INTO dc.protocolo(numero,ocorrencia_id,finalidade,aberto_em,responsavel_id) VALUES($1,$2,'Teste',now(),$3) RETURNING id", ['TEST-'+randomUUID(), occurrence, user])).rows[0].id;
    familyOccurrence = (await client.query("INSERT INTO dc.familia_ocorrencia(familia_id,ocorrencia_id,moradores_declarados,registrado_em,origem) VALUES($1,$2,1,now(),'teste') RETURNING id", [family, occurrence])).rows[0].id;
    deposit = (await client.query("INSERT INTO dc.deposito(nome,local_id,orgao_id) VALUES('Depósito de teste',$1,$2) RETURNING id", [local, org])).rows[0].id;
    material = (await client.query("INSERT INTO dc.material(codigo,nome,unidade,fracionavel) VALUES($1,'Material de teste','un',false) RETURNING id", [randomUUID()])).rows[0].id;
    const movement = (await client.query("INSERT INTO dc.movimentacao_estoque(tipo,destino_deposito_id,responsavel_id,efetivada_em,motivo) VALUES('entrada',$1,$2,now(),'Teste') RETURNING id", [deposit, user])).rows[0].id;
    await client.query('INSERT INTO dc.item_movimentacao(movimentacao_id,material_id,quantidade) VALUES($1,$2,100)', [movement, material]);
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  async function planned(quantity = 3) {
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const id = (await c.query("INSERT INTO dc.entrega(protocolo_id,familia_ocorrencia_id) VALUES($1,$2) RETURNING id", [protocol, familyOccurrence])).rows[0].id;
      await c.query('INSERT INTO dc.item_entrega(entrega_id,material_id,quantidade_planejada) VALUES($1,$2,$3)', [id, material, quantity]);
      await c.query('COMMIT'); return id;
    } catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
  }
  const payload = id => ({ entregaId: id, depositoId: deposit, recebedorId: recipient, telefoneTrabalhador: '5553999999999', telefoneCidadao: '5553999999999' });
  const available = async () => (await getStockOperationsData(op)).materials[0];
  const codes = await releaseRemessa(op, payload(await planned()));
  assert.equal((await available()).balance, '97.000');
  assert.equal((await available()).physical, '100.000');
  assert.equal((await available()).reserved, '3.000');
  await assert.rejects(releaseRemessa({ ...op, organizationId: randomUUID() }, payload(await planned())), e => e.status === 404);
  await assert.rejects(openRemessa('INVALIDO', 'executor'));
  const a = await openRemessa(codes.codigo, 'executor'), b = await openRemessa(codes.codigo, 'executor');
  const citizen = await openRemessa(codes.acompanhamento, 'cidadao');
  assert.equal(verifyRemessa(signRemessa(a), 'executor').id, codes.id);
  assert.equal(verifyRemessa(signRemessa(a)+'x', 'executor'), null);
  await assert.rejects(executeRemessa(citizen, { action: 'assumir' }), e => e.status === 403);
  const results = await Promise.allSettled([executeRemessa(a, { action: 'assumir' }), executeRemessa(b, { action: 'assumir' })]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const worker = results[0].status === 'fulfilled' ? a : b;
  await assert.rejects(readRemessa(worker === a ? b : a), e => e.status === 403);
  await assert.rejects(openRemessa(codes.codigo, 'executor'));
  await assert.rejects(executeRemessa(worker, { action: 'concluir', confirmacao: true, comprovante: 'Teste de recebimento' }));
  await executeRemessa(worker, { action: 'problema', descricao: 'Detalhe interno que não deve ser publicado ao cidadão.' });
  assert(!(await readRemessa(citizen)).eventos.some(e => e.etapa === 'observacao_interna'));
  await executeRemessa(worker, { action: 'retirar' });
  await executeRemessa(worker, { action: 'retirar' });
  assert.equal((await available()).physical, '97.000');
  assert.equal((await available()).reserved, '0');
  await executeRemessa(worker, { action: 'concluir', confirmacao: true, comprovante: 'Recebido integralmente pelo destinatário de teste.' });
  await executeRemessa(worker, { action: 'concluir', confirmacao: true, comprovante: 'Repetição não duplica.' });
  assert.equal((await available()).physical, '97.000');
  assert.equal((await readRemessa(citizen)).estado, 'entregue');
  assert.equal((await pool.query("SELECT count(*) FROM dc.movimentacao_estoque WHERE tipo='saida'")).rows[0].count, '1');
  assert.equal((await pool.query('SELECT situacao FROM dc.entrega WHERE id=(SELECT entrega_id FROM dc.remessa WHERE id=$1)', [codes.id])).rows[0].situacao, 'realizada');
  const encrypted = (await pool.query('SELECT conteudo_cifrado FROM dc.notificacao_whatsapp')).rows;
  assert(encrypted.length >= 8); assert(encrypted.every(n => !n.conteudo_cifrado.includes(codes.codigo)));
  console.log('Reserva, concorrência, sessão, sigilo, retirada e conclusão idempotente: OK.');
  const cancel = await releaseRemessa(op, payload(await planned(5)));
  await manageRemessa(op, { id: cancel.id, action: 'cancelar', motivo: 'Cancelamento de teste' });
  assert.equal((await readRemessa(await openRemessa(cancel.acompanhamento, 'cidadao'))).estado, 'cancelada');
  assert.equal((await available()).balance, '97.000');
  const returned = await releaseRemessa(op, payload(await planned(4)));
  const old = await openRemessa(returned.codigo, 'executor');
  await executeRemessa(old, { action: 'assumir' }); await executeRemessa(old, { action: 'retirar' });
  const replacement = await manageRemessa(op, { id: returned.id, action: 'reemitir', motivo: 'Substituição de executor', telefoneTrabalhador: '5553888888888' });
  assert.equal((await pool.query('SELECT telefone_trabalhador FROM dc.remessa WHERE id=$1', [returned.id])).rows[0].telefone_trabalhador, '5553888888888');
  await assert.rejects(readRemessa(old), e => e.status === 401);
  const next = await openRemessa(replacement.codigo, 'executor'); await executeRemessa(next, { action: 'assumir' });
  await assert.rejects(manageRemessa(op, { id: returned.id, action: 'cancelar', motivo: 'Não permitido após saída' }));
  await manageRemessa(op, { id: returned.id, action: 'devolver', motivo: 'Todos os materiais retornaram ao depósito de teste' });
  assert.equal((await available()).balance, '97.000');
  await assert.rejects(manageRemessa(op, { id: returned.id, action: 'devolver', motivo: 'Não pode devolver duas vezes' }));
  console.log('Cancelamento, reemissão em transporte, revogação e devolução integral sem duplicação: OK.');
  const reserve = await releaseRemessa(op, payload(await planned(90)));
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const m = (await c.query("INSERT INTO dc.movimentacao_estoque(tipo,origem_deposito_id,responsavel_id,efetivada_em,motivo) VALUES('saida',$1,$2,now(),'Tentativa de consumir reserva') RETURNING id", [deposit, op.id])).rows[0].id;
    await c.query('INSERT INTO dc.item_movimentacao(movimentacao_id,material_id,quantidade) VALUES($1,$2,10)', [m, material]);
    await assert.rejects(c.query('COMMIT'), e => e.code === 'P0001');
  } finally { await c.query('ROLLBACK'); c.release(); }
  await manageRemessa(op, { id: reserve.id, action: 'cancelar', motivo: 'Finalização do teste' });
  console.log('Movimentação legada não pode consumir materiais reservados: OK.');
  const { createServer } = require('node:http');
  const { execFile } = require('node:child_process');
  const { promisify } = require('node:util');
  let fail = true;
  const received = [];
  const server = createServer(async (request, response) => {
    let body = ''; for await (const chunk of request) body += chunk;
    const payload = JSON.parse(body);
    assert.equal(request.headers.authorization, 'Bearer integration-test');
    assert.equal(request.headers['idempotency-key'], payload.id);
    received.push(payload);
    response.writeHead(fail ? 503 : 200); response.end('{}');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const env = { ...process.env, WHATSAPP_DISPATCH_URL: `http://127.0.0.1:${server.address().port}`, WHATSAPP_DISPATCH_TOKEN: 'integration-test' };
    await promisify(execFile)(process.execPath, ['scripts/whatsapp-worker.mjs', '--once'], { cwd: root, env });
    const failed = received[0].id;
    const pending = (await pool.query('SELECT tentativas,enviada_em,erro FROM dc.notificacao_whatsapp WHERE id=$1', [failed])).rows[0];
    assert.equal(pending.tentativas, 1); assert.equal(pending.enviada_em, null); assert.equal(pending.erro, 'HTTP 503');
    fail = false;
    await pool.query('UPDATE dc.notificacao_whatsapp SET proxima_em=now() WHERE id=$1', [failed]);
    await promisify(execFile)(process.execPath, ['scripts/whatsapp-worker.mjs', '--once'], { cwd: root, env });
    await promisify(execFile)(process.execPath, ['scripts/whatsapp-worker.mjs', '--once'], { cwd: root, env });
    assert.equal(received[0].id, received[1].id);
    assert((await pool.query('SELECT enviada_em FROM dc.notificacao_whatsapp WHERE id=$1', [failed])).rows[0].enviada_em);
    assert(received.some(r => r.message.includes(codes.codigo)));
    assert(received.some(r => r.message.includes(codes.acompanhamento)));
    console.log('Conector WhatsApp: conteúdo decifrado no envio, falha, nova tentativa e chave idempotente: OK.');
  } finally { await new Promise(resolve => server.close(resolve)); }
}
run().catch(e => { console.error(e); process.exitCode = 1; }).finally(async () => {
  await pool.end(); await require('../src/lib/db.ts').getPostgresPool().end();
});

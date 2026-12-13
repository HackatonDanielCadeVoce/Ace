-- Privilégios mínimos para os endpoints públicos do app mobile (/api/publico/*) no papel nexus_app.
-- Não altera as migrações 001–007 nem concede acesso irrestrito ao schema dc.

GRANT USAGE ON SCHEMA publico TO nexus_app;
GRANT USAGE ON SCHEMA dc TO nexus_app;
GRANT SELECT ON publico.alertas, publico.alertas_areas, publico.areas, publico.abrigos TO nexus_app;
GRANT SELECT ON dc.ocupacao_abrigos TO nexus_app;

GRANT SELECT (id, codigo, nome) ON dc.tipo_ocorrencia TO nexus_app;
GRANT SELECT (id, criado_em, numero, ocorrencia_id, finalidade, situacao, aberto_em, atualizado_em, encerrado_em, responsavel_id) ON dc.protocolo TO nexus_app;
GRANT SELECT (id, ocorrencia_id, imovel_id) ON dc.dano TO nexus_app;
GRANT SELECT (id, protocolo_id, encaminhamento_id, situacao) ON dc.tarefa_atendimento TO nexus_app;
GRANT SELECT (id, protocolo_id, orgao_id, responsavel_id, motivo, prazo, enviado_em, concluido_em, resultado, situacao, atualizado_em) ON dc.encaminhamento TO nexus_app;
GRANT INSERT (enviado_em, motivo, orgao_id, prazo, protocolo_id, responsavel_id, situacao) ON dc.encaminhamento TO nexus_app;
GRANT SELECT (id, operacao_abrigo_id, familia_id, entrada_em, saida_em) ON dc.acolhimento TO nexus_app;
GRANT SELECT (id, inicio, fim) ON dc.operacao_abrigo TO nexus_app;
GRANT SELECT (acolhimento_id, pessoa_id, entrada_em, saida_em) ON dc.pessoa_acolhida TO nexus_app;
GRANT SELECT (id, situacao) ON dc.alerta_publico TO nexus_app;
GRANT SELECT (alerta_id) ON dc.alerta_area TO nexus_app;

GRANT SELECT (id, protocolo_id, solicitante_id, imovel_id, finalidade, solicitada_em, situacao) ON dc.solicitacao_laudo TO nexus_app;
GRANT SELECT (id, protocolo_id, imovel_id, situacao, agendada_em, realizada_em, atualizado_em) ON dc.vistoria TO nexus_app;
GRANT SELECT (id, protocolo_id, solicitacao_laudo_id, vistoria_id, emitido_em) ON dc.documento_emitido TO nexus_app;

GRANT SELECT (id, local_id) ON dc.imovel TO nexus_app;
GRANT INSERT (local_id, tipo, descricao) ON dc.imovel TO nexus_app;

GRANT SELECT (id, logradouro, numero, bairro, municipio, uf, cep) ON dc.local TO nexus_app;
GRANT INSERT (logradouro, numero, bairro, municipio, uf, cep, referencia, ponto, precisao_m, origem) ON dc.local TO nexus_app;

GRANT SELECT (id, nome, cpf, telefone) ON dc.pessoa TO nexus_app;
GRANT INSERT (nome, cpf, telefone) ON dc.pessoa TO nexus_app;

GRANT SELECT (id, criado_em, evento_id, classificacao, tipo_ocorrencia_id, local_id, imovel_id, recebido_em, descricao, prioridade, situacao, registro_origem_id) ON dc.ocorrencia TO nexus_app;
GRANT INSERT (classificacao, tipo_ocorrencia_id, local_id, imovel_id, recebido_em, descricao, prioridade, situacao, registro_origem_id) ON dc.ocorrencia TO nexus_app;
GRANT UPDATE (classificacao, imovel_id, situacao, atualizado_em) ON dc.ocorrencia TO nexus_app;

GRANT SELECT (id, pessoa_id, ocorrencia_id, papel) ON dc.pessoa_ocorrencia TO nexus_app;
GRANT INSERT (pessoa_id, ocorrencia_id, papel, registrado_em, origem) ON dc.pessoa_ocorrencia TO nexus_app;

GRANT INSERT (numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao) ON dc.protocolo TO nexus_app;
GRANT INSERT (protocolo_id, solicitante_id, imovel_id, finalidade, solicitada_em, situacao) ON dc.solicitacao_laudo TO nexus_app;

-- Anexos de cidadãos (fotos em quarentena vinculadas à ocorrência)
GRANT SELECT (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, capturado_em, origem, situacao, registro_origem_id) ON dc.arquivo TO nexus_app;
GRANT INSERT (chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, capturado_em, origem, situacao, registro_origem_id) ON dc.arquivo TO nexus_app;
GRANT SELECT (id, ocorrencia_id, arquivo_id, legenda) ON dc.ocorrencia_arquivo TO nexus_app;
GRANT INSERT (ocorrencia_id, arquivo_id, legenda) ON dc.ocorrencia_arquivo TO nexus_app;

-- Vulnerabilidades, famílias, CadÚnico (leitura) e ingestão idempotente do chatbot WhatsApp (W04)
GRANT SELECT (id, codigo, nome) ON dc.condicao_vulnerabilidade TO nexus_app;
GRANT SELECT (id, codigo, nome, descricao, ativo) ON dc.sistema_origem TO nexus_app;
GRANT INSERT (codigo, nome, descricao, ativo) ON dc.sistema_origem TO nexus_app;
GRANT SELECT (id, sistema_origem_id, chave_lote, criado_em, recebido_em, concluido_em, situacao, erro_resumido) ON dc.lote_importacao TO nexus_app;
GRANT INSERT (sistema_origem_id, chave_lote, recebido_em, concluido_em, situacao, erro_resumido) ON dc.lote_importacao TO nexus_app;
GRANT UPDATE (concluido_em, situacao, erro_resumido, atualizado_em) ON dc.lote_importacao TO nexus_app;
GRANT SELECT (id, sistema_origem_id, tipo_objeto, chave_externa) ON dc.registro_externo TO nexus_app;
GRANT INSERT (sistema_origem_id, tipo_objeto, chave_externa) ON dc.registro_externo TO nexus_app;
GRANT SELECT (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas, erro_resumido) ON dc.registro_importado TO nexus_app;
GRANT INSERT (registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas, erro_resumido) ON dc.registro_importado TO nexus_app;
GRANT UPDATE (processado_em, situacao, tentativas, erro_resumido, atualizado_em) ON dc.registro_importado TO nexus_app;
GRANT SELECT (id, registro_importado_id, pessoa_id, familia_id, ocorrencia_id, arquivo_id, acao, aplicado_em) ON dc.vinculo_importacao TO nexus_app;
GRANT INSERT (registro_importado_id, pessoa_id, familia_id, ocorrencia_id, arquivo_id, acao, aplicado_em) ON dc.vinculo_importacao TO nexus_app;
GRANT SELECT (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) ON dc.familia TO nexus_app;
GRANT INSERT (responsavel_id, cadastrada_em, observacao, registro_origem_id) ON dc.familia TO nexus_app;
GRANT SELECT (id, familia_id, pessoa_id, parentesco, inicio, fim) ON dc.membro_familia TO nexus_app;
GRANT INSERT (familia_id, pessoa_id, parentesco, inicio) ON dc.membro_familia TO nexus_app;
GRANT SELECT (id, familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) ON dc.familia_ocorrencia TO nexus_app;
GRANT INSERT (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) ON dc.familia_ocorrencia TO nexus_app;
GRANT SELECT (id, pessoa_id, condicao_id, inicio, fim, natureza, origem, verificado_em, verificador_id) ON dc.pessoa_vulnerabilidade TO nexus_app;
GRANT INSERT (pessoa_id, condicao_id, inicio, natureza, origem) ON dc.pessoa_vulnerabilidade TO nexus_app;
GRANT SELECT (id, sistema_origem_id, pessoa_id, familia_id, solicitada_em, respondida_em, solicitante_id, referencia_externa, resultado, referencia_resposta, resumo) ON dc.consulta_cad_unico TO nexus_app;

-- Auditoria imutável de acesso LGPD a dados completos (W04)
GRANT SELECT (id, ocorrido_em) ON dc.auditoria TO nexus_app;
GRANT INSERT (usuario_id, acao, entidade, registro_id, ocorrido_em, motivo, campos_alterados, correlacao) ON dc.auditoria TO nexus_app;

-- Entregas, materiais e cadastros auxiliares W05 (equipes, órgãos e fornecedores)
GRANT SELECT (id, codigo, nome, unidade, fracionavel, ativo) ON dc.material TO nexus_app;
GRANT SELECT (id, criado_em, protocolo_id, familia_ocorrencia_id, situacao, prevista_em, realizada_em, atualizado_em, comprovante_id, recebedor_id, responsavel_id, movimentacao_saida_id, transacao_realizacao) ON dc.entrega TO nexus_app;
GRANT INSERT (protocolo_id, familia_ocorrencia_id, situacao, prevista_em) ON dc.entrega TO nexus_app;
GRANT SELECT (id, entrega_id, material_id, quantidade_planejada, quantidade_entregue) ON dc.item_entrega TO nexus_app;
GRANT INSERT (entrega_id, material_id, quantidade_planejada, quantidade_entregue) ON dc.item_entrega TO nexus_app;
GRANT SELECT (id, tipo, compensa_id, entrega_devolucao_id, fornecedor_id, origem_deposito_id, transacao_registro) ON dc.movimentacao_estoque TO nexus_app;

GRANT SELECT (id, criado_em, nome, sigla, tipo, contato, ativo) ON dc.orgao TO nexus_app;
GRANT INSERT (nome, sigla, tipo, contato, ativo) ON dc.orgao TO nexus_app;
GRANT SELECT (id, criado_em, orgao_id, nome, descricao, ativo) ON dc.equipe TO nexus_app;
GRANT INSERT (orgao_id, nome, descricao, ativo) ON dc.equipe TO nexus_app;
GRANT UPDATE (nome, descricao, ativo, atualizado_em) ON dc.equipe TO nexus_app;
GRANT SELECT (id, criado_em, nome, documento, contato, ativo) ON dc.fornecedor TO nexus_app;
GRANT INSERT (nome, documento, contato, ativo) ON dc.fornecedor TO nexus_app;
GRANT UPDATE (nome, documento, contato, ativo, atualizado_em) ON dc.fornecedor TO nexus_app;

-- Privilégios condicionais para remessas (010_remessas.sql, quando presente)
DO $$
BEGIN
  IF to_regclass('dc.remessa') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT (id, entrega_id, orgao_id, criado_por, deposito_id, recebedor_id, estado, movimento_saida_id, comprovante, expira_em, atualizado_em, criado_em) ON dc.remessa TO nexus_app';
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'dc' AND table_name = 'entrega' AND column_name = 'confirmacao_remessa_id'
  ) THEN
    EXECUTE 'GRANT SELECT (confirmacao_remessa_id) ON dc.entrega TO nexus_app';
  END IF;
  IF to_regclass('dc.reserva_remessa') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON dc.reserva_remessa TO nexus_app';
  END IF;
END $$;

-- Operações de abrigo, acolhimento de famílias e leitura de saldo de estoque (/abrigos)
GRANT SELECT, INSERT, UPDATE ON dc.operacao_abrigo, dc.acolhimento, dc.pessoa_acolhida TO nexus_app;
GRANT SELECT, INSERT, UPDATE ON dc.familia, dc.membro_familia TO nexus_app;
GRANT SELECT ON dc.saldo_estoque TO nexus_app;

-- Deferimento/indeferimento de solicitações de laudo (/protocolos-laudos/[id])
GRANT SELECT (atualizado_em, justificativa_decisao) ON dc.solicitacao_laudo TO nexus_app;
GRANT UPDATE (situacao, justificativa_decisao) ON dc.solicitacao_laudo TO nexus_app;

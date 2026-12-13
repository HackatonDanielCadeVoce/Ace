-- Aplique como proprietário após as migrações e grants_publico_mobile.sql.
-- Permissões da aplicação web para login local, abrigos e protocolos/laudos.
\set ON_ERROR_STOP on
BEGIN;
GRANT USAGE ON SCHEMA dc TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, identificador_autenticacao, nome_exibicao)
  ON dc.usuario_interno TO nexus_app;
GRANT SELECT (usuario_id, senha_hash)
  ON dc.credencial_senha TO nexus_app;
GRANT EXECUTE ON FUNCTION dc.registrar_operador_leitura(text, text)
  TO nexus_app;
GRANT SELECT (id, nome, sigla, ativo) ON dc.orgao TO nexus_app;
GRANT SELECT (usuario_id, perfil_id) ON dc.usuario_perfil TO nexus_app;
GRANT SELECT (id, nome, ativo) ON dc.perfil_acesso TO nexus_app;
GRANT SELECT (perfil_id, permissao_id) ON dc.perfil_permissao TO nexus_app;
GRANT SELECT (id, codigo) ON dc.permissao TO nexus_app;
GRANT SELECT (id, numero, ocorrencia_id, aberto_em, responsavel_id, situacao)
  ON dc.protocolo TO nexus_app;
GRANT SELECT (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, registro_origem_id)
  ON dc.ocorrencia TO nexus_app;
GRANT SELECT (id, codigo, nome) ON dc.tipo_ocorrencia TO nexus_app;
GRANT SELECT (id, bairro) ON dc.local TO nexus_app;
GRANT SELECT (protocolo_id) ON dc.solicitacao_laudo TO nexus_app;
GRANT SELECT (protocolo_id, orgao_id, situacao, prazo) ON dc.encaminhamento TO nexus_app;
GRANT SELECT (protocolo_id, responsavel_id, equipe_id, situacao, prazo)
  ON dc.tarefa_atendimento TO nexus_app;
GRANT SELECT (id, orgao_id, ativo) ON dc.equipe TO nexus_app;
GRANT SELECT (protocolo_id, situacao, agendada_em) ON dc.vistoria TO nexus_app;
GRANT SELECT (id, protocolo_id, tipo, emitido_em)
  ON dc.documento_emitido TO nexus_app;
GRANT SELECT (id, protocolo_id, ocorrido_em, autor_id, situacao_anterior, situacao_nova)
  ON dc.historico_protocolo TO nexus_app;
GRANT SELECT (id, registro_externo_id) ON dc.registro_importado TO nexus_app;
GRANT SELECT (id, sistema_origem_id) ON dc.registro_externo TO nexus_app;
GRANT SELECT (id, nome) ON dc.sistema_origem TO nexus_app;
GRANT SELECT (id, numero, ocorrencia_id, aberto_em, responsavel_id, situacao,
              atualizado_em, encerrado_em, motivo_encerramento) ON dc.protocolo TO nexus_app;
GRANT UPDATE (responsavel_id, situacao, encerrado_em, motivo_encerramento) ON dc.protocolo TO nexus_app;
GRANT SELECT (id, classificacao, local_id, imovel_id, recebido_em, registro_origem_id, situacao)
  ON dc.ocorrencia TO nexus_app;
GRANT SELECT (id, protocolo_id, orgao_id, responsavel_id, motivo, enviado_em, prazo,
              concluido_em, atualizado_em, situacao, resultado) ON dc.encaminhamento TO nexus_app;
GRANT INSERT (protocolo_id, orgao_id, responsavel_id, motivo, enviado_em, prazo, situacao)
  ON dc.encaminhamento TO nexus_app;
GRANT UPDATE (situacao, concluido_em, resultado) ON dc.encaminhamento TO nexus_app;
GRANT SELECT (id, protocolo_id, encaminhamento_id, etapa_procedimento_id, equipe_id,
              responsavel_id, descricao, prazo, iniciada_em, concluida_em, situacao,
              atualizado_em, criado_em, resultado) ON dc.tarefa_atendimento TO nexus_app;
GRANT INSERT (protocolo_id, encaminhamento_id, equipe_id, responsavel_id, descricao, prazo, situacao)
  ON dc.tarefa_atendimento TO nexus_app;
GRANT UPDATE (situacao, iniciada_em, concluida_em, resultado) ON dc.tarefa_atendimento TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, nome) ON dc.equipe TO nexus_app;
GRANT SELECT (id, orgao_id, ativo, nome_exibicao) ON dc.usuario_interno TO nexus_app;
GRANT SELECT (id, nome, sigla, ativo) ON dc.orgao TO nexus_app;
GRANT SELECT (id, local_id) ON dc.imovel TO nexus_app;
GRANT SELECT (ocorrencia_id, imovel_id) ON dc.dano TO nexus_app;
GRANT SELECT (id, bairro) ON dc.local TO nexus_app;
GRANT SELECT (id, protocolo_id, imovel_id, equipe_id, agendada_em, realizada_em,
              situacao, atualizado_em, criado_em) ON dc.vistoria TO nexus_app;
GRANT INSERT (protocolo_id, imovel_id, equipe_id, agendada_em, situacao) ON dc.vistoria TO nexus_app;
GRANT UPDATE (situacao, realizada_em, conclusoes, recomendacoes) ON dc.vistoria TO nexus_app;
GRANT SELECT (vistoria_id, arquivo_id) ON dc.vistoria_arquivo TO nexus_app;
GRANT INSERT (vistoria_id, arquivo_id) ON dc.vistoria_arquivo TO nexus_app;
GRANT SELECT (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes,
              hash_conteudo, recebido_em, situacao) ON dc.arquivo TO nexus_app;
GRANT INSERT (chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo,
              recebido_em, origem, situacao) ON dc.arquivo TO nexus_app;
GRANT UPDATE (situacao) ON dc.arquivo TO nexus_app;
GRANT SELECT (id, protocolo_id, solicitada_em, imovel_id, situacao) ON dc.solicitacao_laudo TO nexus_app;
GRANT UPDATE (situacao) ON dc.solicitacao_laudo TO nexus_app;
GRANT SELECT (id, protocolo_id, vistoria_id, solicitacao_laudo_id, tipo, numero, versao,
              emitido_em, emissor_id, arquivo_id, substitui_id, atualizado_em)
  ON dc.documento_emitido TO nexus_app;
GRANT INSERT (protocolo_id, vistoria_id, solicitacao_laudo_id, tipo, numero, versao,
              emitido_em, emissor_id, arquivo_id, substitui_id) ON dc.documento_emitido TO nexus_app;

GRANT SELECT, UPDATE (tentativas, bloqueado_ate) ON dc.credencial_local TO nexus_app;
GRANT SELECT (id, nome, situacao, inicio) ON dc.evento_desastre TO nexus_app;
GRANT SELECT (id, nome, contato_publico, capacidade_cadastrada, local_id, ativo, orgao_id)
  ON dc.abrigo TO nexus_app;
GRANT SELECT (id, logradouro, numero, bairro, municipio, ponto) ON dc.local TO nexus_app;
GRANT UPDATE (situacao, encerrado_em, motivo_encerramento, responsavel_id)
  ON dc.protocolo TO nexus_app;
COMMIT;

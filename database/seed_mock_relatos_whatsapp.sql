-- Carga OPCIONAL de relatos mockados do WhatsApp com fotos de exemplo (Pelotas/RS).
-- ATENÇÃO: NÃO é executada automaticamente pela aplicação e NÃO altera migrações.
-- Execute manualmente apenas em ambiente local/homologação.

-- Mock demonstrativo de relatos do WhatsApp (Pelotas/RS) para visualização em /relatos-whatsapp e /
-- Todos os IDs usam prefixo 22222222-2222-4222-8222-... para facilitar limpeza futura.

BEGIN;

SELECT set_config('app.motivo', 'Carga de mock de relatos WhatsApp para visualizacao', true);

DO $$
DECLARE
  v_sis_wa uuid;
  v_sis_cad uuid;
  v_ev_vendaval uuid := '22222222-2222-4222-8222-000000000001';
  v_ev_enchente uuid := '22222222-2222-4222-8222-000000000002';
  v_lote_id uuid := '22222222-2222-4222-8222-000000000010';
  v_t_vendaval uuid;
  v_t_inundacao uuid;
  v_t_enchente uuid;
  v_t_incendio uuid;
  v_t_queda_arvore uuid;
  v_t_desabamento uuid;
  v_c_pcd uuid;
  v_c_cuidados uuid;
  v_c_gestante uuid;
  v_c_mobilidade uuid;
  v_op_id uuid;
  v_mat_lona uuid;
  v_mat_cesta uuid;

  -- Helper vars for each mock report
  v_re uuid;
  v_ri uuid;
  v_loc uuid;
  v_pes uuid;
  v_fam uuid;
  v_oc uuid;
  v_fo uuid;
  v_prt uuid;
  v_ent uuid;
  v_arq uuid;
BEGIN
  -- Sistema de origem WhatsApp Chatbot
  SELECT id INTO v_sis_wa FROM dc.sistema_origem WHERE codigo = 'whatsapp_chatbot';
  IF v_sis_wa IS NULL THEN
    INSERT INTO dc.sistema_origem (id, codigo, nome, descricao, ativo)
    VALUES ('22222222-2222-4222-8222-000000000003', 'whatsapp_chatbot', 'Chatbot WhatsApp Defesa Civil', 'Ingestão de relatos enviados via WhatsApp (mock local)', true)
    RETURNING id INTO v_sis_wa;
  END IF;

  -- Sistema de origem CadÚnico (para exibir consultas mockadas)
  SELECT id INTO v_sis_cad FROM dc.sistema_origem WHERE codigo = 'cadunico_mock';
  IF v_sis_cad IS NULL THEN
    INSERT INTO dc.sistema_origem (id, codigo, nome, descricao, ativo)
    VALUES ('22222222-2222-4222-8222-000000000004', 'cadunico_mock', 'CadÚnico (Mock local)', 'Consultas demonstrativas CadÚnico', true)
    RETURNING id INTO v_sis_cad;
  END IF;

  -- Operador existente (se houver)
  SELECT id INTO v_op_id FROM dc.usuario_interno WHERE ativo ORDER BY criado_em LIMIT 1;

  -- Catálogos
  SELECT id INTO v_t_vendaval FROM dc.tipo_ocorrencia WHERE codigo = 'vendaval';
  SELECT id INTO v_t_inundacao FROM dc.tipo_ocorrencia WHERE codigo = 'inundacao';
  SELECT id INTO v_t_enchente FROM dc.tipo_ocorrencia WHERE codigo = 'enchente';
  SELECT id INTO v_t_incendio FROM dc.tipo_ocorrencia WHERE codigo = 'incendio';
  SELECT id INTO v_t_queda_arvore FROM dc.tipo_ocorrencia WHERE codigo = 'queda_arvore';
  SELECT id INTO v_t_desabamento FROM dc.tipo_ocorrencia WHERE codigo = 'risco_desabamento';

  SELECT id INTO v_c_pcd FROM dc.condicao_vulnerabilidade WHERE codigo = 'deficiencia';
  SELECT id INTO v_c_cuidados FROM dc.condicao_vulnerabilidade WHERE codigo = 'dependencia_cuidados';
  SELECT id INTO v_c_gestante FROM dc.condicao_vulnerabilidade WHERE codigo = 'gestante';
  SELECT id INTO v_c_mobilidade FROM dc.condicao_vulnerabilidade WHERE codigo = 'mobilidade_reduzida';

  -- Eventos de desastre ativos para enriquecer o painel
  INSERT INTO dc.evento_desastre (id, nome, descricao, inicio, situacao)
  VALUES
    (v_ev_vendaval, 'Vendaval e rajadas S/SE · Pelotas', 'Evento simulado de rajadas fortes atingindo Fragata, Areal e São Gonçalo.', clock_timestamp() - interval '6 hours', 'ativo'),
    (v_ev_enchente, 'Alagamento Orla e Canal São Gonçalo', 'Elevação das águas no Laranjal, Colônia Z3 e Navegantes (mock).', clock_timestamp() - interval '8 hours', 'ativo')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.evento_tipo (evento_id, tipo_ocorrencia_id)
  VALUES (v_ev_vendaval, v_t_vendaval), (v_ev_enchente, v_t_inundacao), (v_ev_enchente, v_t_enchente)
  ON CONFLICT DO NOTHING;

  -- Lote de importação mock
  INSERT INTO dc.lote_importacao (id, sistema_origem_id, chave_lote, recebido_em, concluido_em, situacao)
  VALUES (v_lote_id, v_sis_wa, 'mock-whatsapp-pelotas-001', clock_timestamp() - interval '2 hours', clock_timestamp() - interval '1 hour', 'concluido')
  ON CONFLICT (id) DO NOTHING;

  -- Materiais para vincular às entregas planejadas ("Na entrega")
  INSERT INTO dc.material (id, codigo, nome, unidade, fracionavel, ativo)
  VALUES
    ('22222222-2222-4222-8222-000000000021', 'LONA-MOCK', 'Lona plástica 6x4m', 'un', false, true),
    ('22222222-2222-4222-8222-000000000022', 'CESTA-MOCK', 'Cesta básica emergencial', 'un', false, true)
  ON CONFLICT (id) DO NOTHING;
  v_mat_lona := '22222222-2222-4222-8222-000000000021';
  v_mat_cesta := '22222222-2222-4222-8222-000000000022';

  -- Evita duplicação caso o script seja executado novamente
  IF EXISTS (SELECT 1 FROM dc.ocorrencia WHERE id = '22220101-2222-4222-8222-000000000101') THEN
    RAISE NOTICE 'Mock de relatos WhatsApp já carregado.';
    RETURN;
  END IF;

  -- =========================================================================
  -- RELATO 1: Maria Aparecida Silva · Fragata · Vendaval · Sem triagem · Idoso/PcD
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001101';
  v_ri := '22222222-2222-4222-8222-000000002101';
  v_loc := '22222222-2222-4222-8222-000000003101';
  v_pes := '22222222-2222-4222-8222-000000004101';
  v_fam := '22222222-2222-4222-8222-000000005101';
  v_oc  := '22220101-2222-4222-8222-000000000101';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-001');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a1', 32), 'whatsapp://wa-mock-001', clock_timestamp() - interval '12 minutes', clock_timestamp() - interval '12 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Av. Duque de Caxias', '450', 'Fragata', 'Pelotas', 'RS', 'Próximo ao mercado', public.ST_SetSRID(public.ST_MakePoint(-52.3698, -31.7589), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Maria Aparecida Silva', '41245678981', '53991234410');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '12 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem) VALUES (v_pes, v_c_cuidados, CURRENT_DATE, 'declarada', 'chatbot_whatsapp'), (v_pes, v_c_pcd, CURRENT_DATE, 'declarada', 'chatbot_whatsapp');
  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, v_ev_vendaval, 'natural', v_t_vendaval, v_loc, clock_timestamp() - interval '12 minutes', 'Destelhamento parcial no quarto e cozinha durante rajada de vento. Precisa de lona com urgência.', 'alta', 'recebida', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 4, 'Lona plástica e telhas', clock_timestamp() - interval '12 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '12 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, respondida_em, resultado, referencia_resposta, resumo)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '10 minutes', clock_timestamp() - interval '9 minutes', 'localizado', 'CAD-MOCK-001', 'Cadastro atualizado em 03/2026 · Bolsa Família');
  INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
  VALUES
    ('22222222-2222-4222-8222-000000006101', 'mock/wa-001-telhado.jpg', 'telhado.jpg', 'image/jpeg', 184320, repeat('b1', 32), clock_timestamp() - interval '12 minutes', 'chatbot_whatsapp', 'recebido', v_ri),
    ('22222222-2222-4222-8222-000000006102', 'mock/wa-001-quarto.jpg', 'quarto.jpg', 'image/jpeg', 142100, repeat('b2', 32), clock_timestamp() - interval '12 minutes', 'chatbot_whatsapp', 'recebido', v_ri);
  INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
  VALUES (v_oc, '22222222-2222-4222-8222-000000006101', 'Telhado danificado'), (v_oc, '22222222-2222-4222-8222-000000006102', 'Quarto molhado');

  -- =========================================================================
  -- RELATO 2: Carlos Mendes · Areal · Vendaval · Na entrega · Dependência de cuidados
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001102';
  v_ri := '22222222-2222-4222-8222-000000002102';
  v_loc := '22222222-2222-4222-8222-000000003102';
  v_pes := '22222222-2222-4222-8222-000000004102';
  v_fam := '22222222-2222-4222-8222-000000005102';
  v_oc  := '22220102-2222-4222-8222-000000000102';
  v_prt := '22222222-2222-4222-8222-000000007102';
  v_ent := '22222222-2222-4222-8222-000000008102';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-002');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a2', 32), 'whatsapp://wa-mock-002', clock_timestamp() - interval '25 minutes', clock_timestamp() - interval '25 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua das Acácias', '120', 'Areal', 'Pelotas', 'RS', 'Esquina com Av. Domingos de Almeida', public.ST_SetSRID(public.ST_MakePoint(-52.3135, -31.7632), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Carlos Eduardo Mendes', '51212865464', '53992341286');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '25 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem) VALUES (v_pes, v_c_cuidados, CURRENT_DATE, 'declarada', 'chatbot_whatsapp');
  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, v_ev_vendaval, 'natural', v_t_vendaval, v_loc, clock_timestamp() - interval '25 minutes', 'Telhas arrancadas na sala; duas crianças pequenas em casa.', 'media', 'em_atendimento', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem)
  VALUES (v_fam, v_oc, 5, 'Lona e cesta básica', clock_timestamp() - interval '25 minutes', 'chatbot_whatsapp')
  RETURNING id INTO v_fo;
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '25 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, respondida_em, resultado, referencia_resposta, resumo)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '20 minutes', clock_timestamp() - interval '19 minutes', 'localizado', 'CAD-MOCK-002', 'Cadastro localizado · 5 membros');
  INSERT INTO dc.protocolo (id, numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
  VALUES (v_prt, 'PRT-MOCK-2026-0001', v_oc, 'Entrega emergencial de insumos', clock_timestamp() - interval '18 minutes', v_op_id, 'em_execucao');
  INSERT INTO dc.entrega (id, protocolo_id, familia_ocorrencia_id, situacao, prevista_em, responsavel_id)
  VALUES (v_ent, v_prt, v_fo, 'planejada', clock_timestamp() + interval '2 hours', v_op_id);
  INSERT INTO dc.item_entrega (entrega_id, material_id, quantidade_planejada) VALUES (v_ent, v_mat_lona, 2), (v_ent, v_mat_cesta, 1);
  INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
  VALUES ('22222222-2222-4222-8222-000000006103', 'mock/wa-002-sala.jpg', 'sala.jpg', 'image/jpeg', 150000, repeat('b3', 32), clock_timestamp() - interval '25 minutes', 'chatbot_whatsapp', 'recebido', v_ri);
  INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda) VALUES (v_oc, '22222222-2222-4222-8222-000000006103', 'Cobertura da sala');

  -- =========================================================================
  -- RELATO 3: Rosa Pereira · Laranjal · Inundação · Sem triagem · Mobilidade reduzida
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001103';
  v_ri := '22222222-2222-4222-8222-000000002103';
  v_loc := '22222222-2222-4222-8222-000000003103';
  v_pes := '22222222-2222-4222-8222-000000004103';
  v_fam := '22222222-2222-4222-8222-000000005103';
  v_oc  := '22220103-2222-4222-8222-000000000103';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-003');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a3', 32), 'whatsapp://wa-mock-003', clock_timestamp() - interval '38 minutes', clock_timestamp() - interval '38 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Av. Rio Grande', '80', 'Laranjal', 'Pelotas', 'RS', 'Balneário Santo Antônio', public.ST_SetSRID(public.ST_MakePoint(-52.2300, -31.7650), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Rosa Maria Pereira', '61330715594', '53993451285');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '38 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem) VALUES (v_pes, v_c_mobilidade, CURRENT_DATE, 'declarada', 'chatbot_whatsapp');
  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, v_ev_enchente, 'natural', v_t_inundacao, v_loc, clock_timestamp() - interval '38 minutes', 'Água entrou cerca de 25 cm no pátio e cozinha; moradora idosa com dificuldade de locomoção.', 'alta', 'recebida', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 3, 'Avaliação de abrigo e apoio para remoção', clock_timestamp() - interval '38 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '38 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, resultado)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '35 minutes', 'pendente');
  INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
  VALUES ('22222222-2222-4222-8222-000000006104', 'mock/wa-003-interior.jpg', 'interior-casa.jpg', 'image/jpeg', 210400, repeat('b4', 32), clock_timestamp() - interval '38 minutes', 'chatbot_whatsapp', 'recebido', v_ri);
  INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda) VALUES (v_oc, '22222222-2222-4222-8222-000000006104', 'Interior da residência');

  -- =========================================================================
  -- RELATO 4: Jorge Lima · Colônia Z3 · Enchente · Triado · Sem vulnerabilidade
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001104';
  v_ri := '22222222-2222-4222-8222-000000002104';
  v_loc := '22222222-2222-4222-8222-000000003104';
  v_pes := '22222222-2222-4222-8222-000000004104';
  v_fam := '22222222-2222-4222-8222-000000005104';
  v_oc  := '22220104-2222-4222-8222-000000000104';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-004');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a4', 32), 'whatsapp://wa-mock-004', clock_timestamp() - interval '55 minutes', clock_timestamp() - interval '55 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua Rafael Brusque', '72', 'Colônia Z3', 'Pelotas', 'RS', 'Próximo ao trapiche', public.ST_SetSRID(public.ST_MakePoint(-52.1560, -31.7010), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Jorge Luís Lima', '71421087464', '53994561284');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '55 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, v_ev_enchente, 'natural', v_t_enchente, v_loc, clock_timestamp() - interval '55 minutes', 'Alagamento na via principal e perda de móveis na peça dos fundos.', 'media', 'em_triagem', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 2, 'Colchões e kit higiene', clock_timestamp() - interval '55 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '55 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, respondida_em, resultado)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '50 minutes', clock_timestamp() - interval '49 minutes', 'nao_localizado');

  -- =========================================================================
  -- RELATO 5: Ana Clara Ribeiro · Navegantes · Vendaval · Na entrega · Gestante
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001105';
  v_ri := '22222222-2222-4222-8222-000000002105';
  v_loc := '22222222-2222-4222-8222-000000003105';
  v_pes := '22222222-2222-4222-8222-000000004105';
  v_fam := '22222222-2222-4222-8222-000000005105';
  v_oc  := '22220105-2222-4222-8222-000000000105';
  v_prt := '22222222-2222-4222-8222-000000007105';
  v_ent := '22222222-2222-4222-8222-000000008105';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-005');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a5', 32), 'whatsapp://wa-mock-005', clock_timestamp() - interval '70 minutes', clock_timestamp() - interval '70 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua Darcy Vargas', '206', 'Navegantes', 'Pelotas', 'RS', 'Próximo ao dique', public.ST_SetSRID(public.ST_MakePoint(-52.3260, -31.7820), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Ana Clara Ribeiro', '81579304214', '53995671283');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '70 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem) VALUES (v_pes, v_c_gestante, CURRENT_DATE, 'declarada', 'chatbot_whatsapp');
  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, v_ev_vendaval, 'natural', v_t_vendaval, v_loc, clock_timestamp() - interval '70 minutes', 'Cumeeira solta e infiltração no telhado; gestante de 7 meses na residência.', 'alta', 'em_atendimento', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem)
  VALUES (v_fam, v_oc, 3, 'Lona plástica e kit enxoval', clock_timestamp() - interval '70 minutes', 'chatbot_whatsapp')
  RETURNING id INTO v_fo;
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '70 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, respondida_em, resultado, referencia_resposta, resumo)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '65 minutes', clock_timestamp() - interval '64 minutes', 'localizado', 'CAD-MOCK-005', 'Gestante cadastrada · CRAS São Gonçalo');
  INSERT INTO dc.protocolo (id, numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
  VALUES (v_prt, 'PRT-MOCK-2026-0002', v_oc, 'Entrega emergencial de insumos', clock_timestamp() - interval '60 minutes', v_op_id, 'em_execucao');
  INSERT INTO dc.entrega (id, protocolo_id, familia_ocorrencia_id, situacao, prevista_em, responsavel_id)
  VALUES (v_ent, v_prt, v_fo, 'planejada', clock_timestamp() + interval '1 hour', v_op_id);
  INSERT INTO dc.item_entrega (entrega_id, material_id, quantidade_planejada) VALUES (v_ent, v_mat_lona, 1);

  -- =========================================================================
  -- RELATO 6: Paulo Roberto Souza · Três Vendas · Incêndio (Individual) · Sem triagem
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001106';
  v_ri := '22222222-2222-4222-8222-000000002106';
  v_loc := '22222222-2222-4222-8222-000000003106';
  v_pes := '22222222-2222-4222-8222-000000004106';
  v_fam := '22222222-2222-4222-8222-000000005106';
  v_oc  := '22220106-2222-4222-8222-000000000106';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-006');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a6', 32), 'whatsapp://wa-mock-006', clock_timestamp() - interval '90 minutes', clock_timestamp() - interval '90 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua São Jorge', '51', 'Três Vendas', 'Pelotas', 'RS', 'Próximo à Av. Fernando Osório', public.ST_SetSRID(public.ST_MakePoint(-52.3455, -31.7242), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Paulo Roberto Souza', '91668232006', '53996781282');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '90 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.ocorrencia (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, 'individual', v_t_incendio, v_loc, clock_timestamp() - interval '90 minutes', 'Princípio de incêndio por curto-circuito atingiu forro da cozinha; Bombeiros controlaram, precisa vistoria estrutural.', 'alta', 'recebida', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 2, 'Vistoria estrutural e laudo', clock_timestamp() - interval '90 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '90 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
  VALUES ('22222222-2222-4222-8222-000000006105', 'mock/wa-006-fachada.jpg', 'fachada.jpg', 'image/jpeg', 195000, repeat('b5', 32), clock_timestamp() - interval '90 minutes', 'chatbot_whatsapp', 'recebido', v_ri);
  INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda) VALUES (v_oc, '22222222-2222-4222-8222-000000006105', 'Fachada e forro');

  -- =========================================================================
  -- RELATO 7: Luiza Ferreira · Centro · Queda de árvore (Individual) · Triado
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001107';
  v_ri := '22222222-2222-4222-8222-000000002107';
  v_loc := '22222222-2222-4222-8222-000000003107';
  v_pes := '22222222-2222-4222-8222-000000004107';
  v_fam := '22222222-2222-4222-8222-000000005107';
  v_oc  := '22220107-2222-4222-8222-000000000107';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-007');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a7', 32), 'whatsapp://wa-mock-007', clock_timestamp() - interval '110 minutes', clock_timestamp() - interval '110 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua Andrade Neves', '340', 'Centro', 'Pelotas', 'RS', 'Próximo à Praça Coronel Pedro Osório', public.ST_SetSRID(public.ST_MakePoint(-52.3376, -31.7654), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Luiza Fernandes', '31702498190', '53997891281');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '110 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.ocorrencia (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, 'individual', v_t_queda_arvore, v_loc, clock_timestamp() - interval '110 minutes', 'Galho de grande porte caiu sobre o muro lateral bloqueando a saída da garagem.', 'baixa', 'em_triagem', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 1, 'Corte e remoção de galho', clock_timestamp() - interval '110 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '110 minutes', 'chatbot_whatsapp');

  -- =========================================================================
  -- RELATO 8: Antônio Costa · São Gonçalo · Risco de desabamento (Individual) · Sem triagem · Idoso/Mobilidade
  -- =========================================================================
  v_re := '22222222-2222-4222-8222-000000001108';
  v_ri := '22222222-2222-4222-8222-000000002108';
  v_loc := '22222222-2222-4222-8222-000000003108';
  v_pes := '22222222-2222-4222-8222-000000004108';
  v_fam := '22222222-2222-4222-8222-000000005108';
  v_oc  := '22220108-2222-4222-8222-000000000108';

  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa) VALUES (v_re, v_sis_wa, 'relato_whatsapp', 'wa-mock-008');
  INSERT INTO dc.registro_importado (id, registro_externo_id, lote_id, versao_origem, hash_conteudo, referencia_payload, recebido_em, processado_em, situacao, tentativas)
  VALUES (v_ri, v_re, v_lote_id, 'v1', repeat('a8', 32), 'whatsapp://wa-mock-008', clock_timestamp() - interval '135 minutes', clock_timestamp() - interval '135 minutes', 'processado', 1);
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem)
  VALUES (v_loc, 'Rua do Canal', '118', 'São Gonçalo', 'Pelotas', 'RS', 'Próximo à ponte', public.ST_SetSRID(public.ST_MakePoint(-52.3310, -31.7790), 4326), 'chatbot_whatsapp');
  INSERT INTO dc.pessoa (id, nome, cpf, telefone) VALUES (v_pes, 'Antônio Carlos Costa', '21853419010', '53998904190');
  INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao, registro_origem_id) VALUES (v_fam, v_pes, clock_timestamp() - interval '135 minutes', 'Família declarada via chatbot WhatsApp (mock)', v_ri);
  INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio) VALUES (v_fam, v_pes, 'responsavel', CURRENT_DATE);
  INSERT INTO dc.pessoa_vulnerabilidade (pessoa_id, condicao_id, inicio, natureza, origem) VALUES (v_pes, v_c_mobilidade, CURRENT_DATE, 'declarada', 'chatbot_whatsapp');
  INSERT INTO dc.ocorrencia (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao, registro_origem_id)
  VALUES (v_oc, 'individual', v_t_desabamento, v_loc, clock_timestamp() - interval '135 minutes', 'Rachaduras novas na parede dos fundos após solo encharcado; solicita vistoria técnica.', 'alta', 'recebida', v_ri);
  INSERT INTO dc.familia_ocorrencia (familia_id, ocorrencia_id, moradores_declarados, necessidades, registrado_em, origem) VALUES (v_fam, v_oc, 2, 'Vistoria estrutural urgente', clock_timestamp() - interval '135 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.pessoa_ocorrencia (pessoa_id, ocorrencia_id, papel, registrado_em, origem) VALUES (v_pes, v_oc, 'solicitante', clock_timestamp() - interval '135 minutes', 'chatbot_whatsapp');
  INSERT INTO dc.consulta_cad_unico (sistema_origem_id, familia_id, solicitada_em, respondida_em, resultado)
  VALUES (v_sis_cad, v_fam, clock_timestamp() - interval '130 minutes', clock_timestamp() - interval '129 minutes', 'indisponivel');
  INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
  VALUES ('22222222-2222-4222-8222-000000006106', 'mock/wa-008-parede.jpg', 'parede-rachadura.jpg', 'image/jpeg', 168000, repeat('b6', 32), clock_timestamp() - interval '135 minutes', 'chatbot_whatsapp', 'recebido', v_ri);
  INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda) VALUES (v_oc, '22222222-2222-4222-8222-000000006106', 'Rachadura na parede');

END $$;

COMMIT;

BEGIN;
SELECT set_config('app.motivo', 'Vincula fotos de exemplo aos relatos mock WhatsApp', true);

INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006101', '/mock-relatos/wa-001-telhado.jpg', 'wa-001-telhado.jpg', 'image/jpeg', 973123, 'ba2779a4186ab2773d53a4479c856550ca228b4897434f9a9f0d312dedf329c3', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002101')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220101-2222-4222-8222-000000000101', '22222222-2222-4222-8222-000000006101', 'Telhado danificado')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006102', '/mock-relatos/wa-001-quarto.jpg', 'wa-001-quarto.jpg', 'image/jpeg', 637255, 'f726a7787779eabc7d87ce3e0137eb1070333eb57f616356a391d9f75f9c9f8a', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002101')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220101-2222-4222-8222-000000000101', '22222222-2222-4222-8222-000000006102', 'Quarto molhado')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006103', '/mock-relatos/wa-002-sala.jpg', 'wa-002-sala.jpg', 'image/jpeg', 710891, 'f5f2e2479734f7d51bcc5a4b85a3533c67166e881fa1d007c7a3a2a2963a0b25', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002102')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220102-2222-4222-8222-000000000102', '22222222-2222-4222-8222-000000006103', 'Cobertura da sala')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006104', '/mock-relatos/wa-003-interior.jpg', 'wa-003-interior.jpg', 'image/jpeg', 211393, '0c11d6119d3aa3b9c7a31dcb58bfbf8121de113525528797fb5525754a9b1a95', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002103')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220103-2222-4222-8222-000000000103', '22222222-2222-4222-8222-000000006104', 'Residências alagadas')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006107', '/mock-relatos/wa-004-enchente.jpg', 'wa-004-enchente.jpg', 'image/jpeg', 185510, '5781ff841bbb2642870588c84fd2cb9f796e9066813fa8ca9de46370d09f825c', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002104')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220104-2222-4222-8222-000000000104', '22222222-2222-4222-8222-000000006107', 'Via e quintais alagados')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006108', '/mock-relatos/wa-005-cumeeira.jpg', 'wa-005-cumeeira.jpg', 'image/jpeg', 240211, '71fd5045cbea49747669fe4aaeed3e965c26f0f5123d3b1dd2713b3c1ee6902a', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002105')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220105-2222-4222-8222-000000000105', '22222222-2222-4222-8222-000000006108', 'Cumeeira danificada')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006105', '/mock-relatos/wa-006-incendio.jpg', 'wa-006-incendio.jpg', 'image/jpeg', 236225, '13249ea40fab9ebb7e74b663681a5d9672f0fd70dc8d93327f99759eedde1696', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002106')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220106-2222-4222-8222-000000000106', '22222222-2222-4222-8222-000000006105', 'Telhado e fachada após incêndio')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006109', '/mock-relatos/wa-007-arvore.jpg', 'wa-007-arvore.jpg', 'image/jpeg', 200728, '71668aae1d71c7a4fa960a2a9a6fbf3c9d4659302e78bd6d8d366eb99e6ce4b5', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002107')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220107-2222-4222-8222-000000000107', '22222222-2222-4222-8222-000000006109', 'Árvore caída junto ao muro')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;


INSERT INTO dc.arquivo (id, chave_armazenamento, nome_original, mime_type, tamanho_bytes, hash_conteudo, recebido_em, origem, situacao, registro_origem_id)
VALUES ('22222222-2222-4222-8222-000000006106', '/mock-relatos/wa-008-parede.jpg', 'wa-008-parede.jpg', 'image/jpeg', 161553, '65220de1b531e230dcd29836006ed44fba233de3d2fc5efecaed400af3bffa4c', clock_timestamp(), 'chatbot_whatsapp', 'recebido', '22222222-2222-4222-8222-000000002108')
ON CONFLICT (id) DO UPDATE SET
  chave_armazenamento = EXCLUDED.chave_armazenamento,
  nome_original = EXCLUDED.nome_original,
  tamanho_bytes = EXCLUDED.tamanho_bytes,
  hash_conteudo = EXCLUDED.hash_conteudo;
INSERT INTO dc.ocorrencia_arquivo (ocorrencia_id, arquivo_id, legenda)
VALUES ('22220108-2222-4222-8222-000000000108', '22222222-2222-4222-8222-000000006106', 'Rachadura estrutural na parede')
ON CONFLICT (ocorrencia_id, arquivo_id) DO UPDATE SET legenda = EXCLUDED.legenda;

COMMIT;

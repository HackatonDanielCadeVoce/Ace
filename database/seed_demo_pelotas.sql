-- Carga OPCIONAL de dados de demonstração/homologação de Pelotas para o Minuano.
-- ATENÇÃO: NÃO é executada automaticamente pela aplicação e NÃO altera migrações 001–007.
-- Execute manualmente apenas em ambiente local/homologação:
--   psql -v ON_ERROR_STOP=1 -U defesa_civil -d defesa_civil -f database/seed_demo_pelotas.sql

BEGIN;

SELECT set_config('app.motivo', 'Carga opcional de demonstracao Pelotas (staging/dev)', true);

DO $$
DECLARE
  v_orgao_id uuid := '11111111-1111-4111-8111-111111111101';
  v_op_id uuid;
  v_fonte_id uuid := '11111111-1111-4111-8111-111111111102';
  v_area_laranjal uuid := '11111111-1111-4111-8111-111111111201';
  v_area_z3 uuid := '11111111-1111-4111-8111-111111111202';
  v_area_navegantes uuid := '11111111-1111-4111-8111-111111111203';
  v_alerta_id uuid := '11111111-1111-4111-8111-111111111301';
  v_dep_local_id uuid := '11111111-1111-4111-8111-111111111400';
  v_dep_id uuid := '11111111-1111-4111-8111-111111111401';
  v_mov_id uuid := '11111111-1111-4111-8111-111111111402';
  v_mat_telha uuid := '11111111-1111-4111-8111-111111111501';
  v_mat_lona uuid := '11111111-1111-4111-8111-111111111502';
  v_mat_cesta uuid := '11111111-1111-4111-8111-111111111503';
  v_abr_l1 uuid := '11111111-1111-4111-8111-111111111601';
  v_abr_1 uuid := '11111111-1111-4111-8111-111111111611';
  v_abr_l2 uuid := '11111111-1111-4111-8111-111111111602';
  v_abr_2 uuid := '11111111-1111-4111-8111-111111111612';
  v_abr_l3 uuid := '11111111-1111-4111-8111-111111111603';
  v_abr_3 uuid := '11111111-1111-4111-8111-111111111613';
  v_abr_l4 uuid := '11111111-1111-4111-8111-111111111604';
  v_abr_4 uuid := '11111111-1111-4111-8111-111111111614';
  v_loc_oc1 uuid := '11111111-1111-4111-8111-111111111701';
  v_imv_oc1 uuid := '11111111-1111-4111-8111-111111111702';
  v_oc_ind uuid := '11111111-1111-4111-8111-111111111703';
  v_prt_ind uuid := '11111111-1111-4111-8111-111111111704';
  v_loc_oc2 uuid := '11111111-1111-4111-8111-111111111801';
  v_oc_nat uuid := '11111111-1111-4111-8111-111111111802';
  v_tipo_desab uuid;
  v_tipo_vend uuid;
BEGIN
  INSERT INTO dc.orgao (id, nome, sigla, tipo, contato, ativo)
  VALUES (v_orgao_id, 'Defesa Civil de Pelotas', 'DC-PEL', 'defesa_civil', '199', true)
  ON CONFLICT (id) DO NOTHING;

  SELECT id INTO v_op_id FROM dc.usuario_interno WHERE ativo ORDER BY criado_em LIMIT 1;
  IF v_op_id IS NULL THEN
    v_op_id := '11111111-1111-4111-8111-111111111110';
    INSERT INTO dc.usuario_interno (id, orgao_id, identificador_autenticacao, nome_exibicao, ativo)
    VALUES (v_op_id, v_orgao_id, 'seed|coordenador-pelotas', 'Coordenador Defesa Civil (Demo)', true)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  INSERT INTO dc.fonte_dados (id, nome, organizacao, referencia, descricao, ativo)
  VALUES (v_fonte_id, 'Minuano · Demonstração de Pelotas', 'Prefeitura Municipal de Pelotas', 'Boletim Municipal Demo', 'Fonte demonstrativa local', true)
  ON CONFLICT (id) DO NOTHING;

  -- 3 áreas geográficas publicáveis (MULTIPOLYGON SRID 4326)
  INSERT INTO dc.area_geografica (id, nome, categoria, geometria, fonte_id, emitida_em, valida_desde, valida_ate, publicavel)
  VALUES
    (
      v_area_laranjal,
      'Orla do Laranjal',
      'risco_enchente',
      public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.248 -31.782, -52.212 -31.782, -52.212 -31.745, -52.248 -31.745, -52.248 -31.782))'), 4326)),
      v_fonte_id, clock_timestamp(), clock_timestamp() - interval '1 hour', clock_timestamp() + interval '7 days', true
    ),
    (
      v_area_z3,
      'Colônia de Pescadores Z3',
      'risco_enchente',
      public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.172 -31.714, -52.140 -31.714, -52.140 -31.688, -52.172 -31.688, -52.172 -31.714))'), 4326)),
      v_fonte_id, clock_timestamp(), clock_timestamp() - interval '1 hour', clock_timestamp() + interval '7 days', true
    ),
    (
      v_area_navegantes,
      'Faixa Sul / Canal São Gonçalo',
      'vento_previsto',
      public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.365 -31.795, -52.310 -31.795, -52.310 -31.760, -52.365 -31.760, -52.365 -31.795))'), 4326)),
      v_fonte_id, clock_timestamp(), clock_timestamp() - interval '1 hour', clock_timestamp() + interval '7 days', true
    )
  ON CONFLICT (id) DO NOTHING;

  -- Alerta público ativo vinculado às áreas
  INSERT INTO dc.alerta_publico (
    id, fonte_id, titulo, mensagem, severidade, situacao,
    emitido_em, valido_desde, valido_ate, publicado_em, publicador_id
  )
  VALUES (
    v_alerta_id,
    v_fonte_id,
    'Ventos fortes e elevação da orla',
    'Defesa Civil acompanha rajadas S/SE e risco de alagamento pontual na Orla do Laranjal, Colônia Z3 e Navegantes. Evite vias alagadas e acione 199 em emergência.',
    'alerta',
    'publicado',
    clock_timestamp(),
    clock_timestamp() - interval '30 minutes',
    clock_timestamp() + interval '12 hours',
    clock_timestamp(),
    v_op_id
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.alerta_area (alerta_id, area_id)
  SELECT v_alerta_id, a.id
  FROM (VALUES (v_area_laranjal), (v_area_z3), (v_area_navegantes)) AS a(id)
  WHERE NOT EXISTS (
    SELECT 1 FROM dc.alerta_area aa WHERE aa.alerta_id = v_alerta_id AND aa.area_id = a.id
  );

  -- 4 abrigos municipais com operações abertas
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, cep, referencia, ponto, origem)
  VALUES
    (v_abr_l1, 'Rua Leopoldo Brod', '3200', 'Três Vendas', 'Pelotas', 'RS', '96070000', 'Abrigo Cenecista / Três Vendas', public.ST_SetSRID(public.ST_MakePoint(-52.3455, -31.7242), 4326), 'cadastro_oficial'),
    (v_abr_l2, 'Av. Duque de Caxias', '250', 'Fragata', 'Pelotas', 'RS', '96030002', 'Abrigo Fragata', public.ST_SetSRID(public.ST_MakePoint(-52.3698, -31.7589), 4326), 'cadastro_oficial'),
    (v_abr_l3, 'Rua Marcílio Dias', '1597', 'Centro', 'Pelotas', 'RS', '96020480', 'Ginásio Municipal / Centro', public.ST_SetSRID(public.ST_MakePoint(-52.3376, -31.7654), 4326), 'cadastro_oficial'),
    (v_abr_l4, 'Av. Juscelino Kubitschek', '2100', 'Areal', 'Pelotas', 'RS', '96080000', 'Abrigo Areal / Laranjal', public.ST_SetSRID(public.ST_MakePoint(-52.3135, -31.7632), 4326), 'cadastro_oficial')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.abrigo (id, nome, local_id, orgao_id, capacidade_cadastrada, contato_publico, ativo)
  VALUES
    (v_abr_1, 'ESEF / UFPel Três Vendas', v_abr_l1, v_orgao_id, 220, '(53) 199', true),
    (v_abr_2, 'Centro Comunitário Fragata', v_abr_l2, v_orgao_id, 150, '(53) 199', true),
    (v_abr_3, 'Ginásio Municipal Karosso', v_abr_l3, v_orgao_id, 280, '(53) 199', true),
    (v_abr_4, 'Escola Ferreira Viana (Areal)', v_abr_l4, v_orgao_id, 160, '(53) 199', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.operacao_abrigo (abrigo_id, inicio, capacidade_operacional, situacao)
  SELECT a.id, clock_timestamp() - interval '1 hour', a.cap, 'aberta'
  FROM (VALUES (v_abr_1, 220), (v_abr_2, 150), (v_abr_3, 280), (v_abr_4, 160)) AS a(id, cap)
  WHERE NOT EXISTS (
    SELECT 1 FROM dc.operacao_abrigo op WHERE op.abrigo_id = a.id AND op.situacao = 'aberta'
  );

  -- Depósito e estoque inicial
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, referencia, origem)
  VALUES (v_dep_local_id, 'Av. Bento Gonçalves', '4820', 'Porto', 'Pelotas', 'RS', 'Hub Logístico Defesa Civil', 'cadastro_oficial')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.deposito (id, nome, local_id, orgao_id, ativo)
  VALUES (v_dep_id, 'Depósito Central Defesa Civil Pelotas', v_dep_local_id, v_orgao_id, true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.material (id, codigo, nome, descricao, unidade, fracionavel, ativo)
  VALUES
    (v_mat_telha, 'MAT-TELHA-6MM', 'Telha fibrocimento 6mm', 'Cobertura emergencial para destelhamentos', 'unidades', false, true),
    (v_mat_lona, 'MAT-LONA-8X4', 'Lona plástica 8x4m', 'Proteção provisória de telhados', 'unidades', false, true),
    (v_mat_cesta, 'MAT-CESTA-BAS', 'Cesta básica familiar', 'Alimentos não perecíveis para 4 pessoas', 'unidades', false, true)
  ON CONFLICT (id) DO NOTHING;

  IF NOT EXISTS (SELECT 1 FROM dc.movimentacao_estoque WHERE id = v_mov_id) THEN
    INSERT INTO dc.movimentacao_estoque (
      id, tipo, destino_deposito_id, responsavel_id, efetivada_em, motivo
    )
    VALUES (
      v_mov_id, 'entrada', v_dep_id, v_op_id, clock_timestamp(), 'Saldo inicial de demonstração'
    );
    INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
    VALUES
      (v_mov_id, v_mat_telha, 600),
      (v_mov_id, v_mat_lona, 250),
      (v_mov_id, v_mat_cesta, 400);
  END IF;

  -- Ocorrências e protocolo individual de exemplo
  SELECT id INTO v_tipo_desab FROM dc.tipo_ocorrencia WHERE codigo = 'risco_desabamento' LIMIT 1;
  SELECT id INTO v_tipo_vend FROM dc.tipo_ocorrencia WHERE codigo = 'vendaval' LIMIT 1;

  IF v_tipo_desab IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dc.ocorrencia WHERE id = v_oc_ind) THEN
    INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, cep, referencia, origem)
    VALUES (v_loc_oc1, 'Rua Major Cícero', '210', 'Porto', 'Pelotas', 'RS', '96015360', 'Imóvel em vistoria demo', 'app_populacao')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO dc.imovel (id, local_id, tipo, descricao)
    VALUES (v_imv_oc1, v_loc_oc1, 'residencia', 'Residência unifamiliar com trinca estrutural (demo)')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO dc.ocorrencia (id, classificacao, tipo_ocorrencia_id, local_id, imovel_id, recebido_em, descricao, prioridade, situacao)
    VALUES (v_oc_ind, 'individual', v_tipo_desab, v_loc_oc1, v_imv_oc1, clock_timestamp() - interval '2 hours', 'Solicitação demonstrativa de vistoria por risco estrutural', 'alta', 'em_triagem');
    INSERT INTO dc.protocolo (id, numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
    VALUES (v_prt_ind, 'PRT-2026-0401', v_oc_ind, 'Solicitação de laudo habitacional (demo)', clock_timestamp() - interval '2 hours', v_op_id, 'aberto')
    ON CONFLICT (numero) DO NOTHING;
  END IF;

  IF v_tipo_vend IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dc.ocorrencia WHERE id = v_oc_nat) THEN
    INSERT INTO dc.local (id, logradouro, bairro, municipio, uf, referencia, ponto, origem)
    VALUES (v_loc_oc2, 'Av. Pinheiro Machado', 'Fragata', 'Pelotas', 'RS', 'Área com destelhamentos (demo)', public.ST_SetSRID(public.ST_MakePoint(-52.3690, -31.7580), 4326), 'chatbot_whatsapp')
    ON CONFLICT (id) DO NOTHING;
    INSERT INTO dc.ocorrencia (id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao)
    VALUES (v_oc_nat, 'natural', v_tipo_vend, v_loc_oc2, clock_timestamp() - interval '1 hour', 'Relato demonstrativo de destelhamento após rajada de vento', 'media', 'recebida');
  END IF;
END $$;

COMMIT;

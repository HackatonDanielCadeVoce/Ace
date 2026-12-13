-- Carga OPCIONAL de dados mockados para Mapeamento de Danos (Pelotas/RS).
-- Execute manualmente apenas em ambiente local/homologação.

-- Mock demonstrativo para W06 (/mapeamento-danos) nos 2 eventos ativos de Pelotas
-- IDs usam prefixo 33330001-... / 33330002-... para fácil identificação e limpeza.

BEGIN;

SELECT set_config('app.motivo', 'Carga de mock para Mapeamento de Danos (Pelotas)', true);

DO $$
DECLARE
  v_op_id uuid;
  v_ev_vendaval uuid := '22222222-2222-4222-8222-000000000001';
  v_ev_enchente uuid := '22222222-2222-4222-8222-000000000002';
  v_t_vendaval uuid;
  v_t_inundacao uuid;
  v_loc_ev1 uuid := '33333333-3333-4333-8333-000000000001';
  v_loc_ev2 uuid := '33333333-3333-4333-8333-000000000002';
  v_oc_ev1  uuid := '33330001-3333-4333-8333-000000000001';
  v_oc_ev2  uuid := '33330002-3333-4333-8333-000000000002';
  v_prt_ev1 uuid := '33333333-3333-4333-8333-000000000101';
  v_prt_ev2 uuid := '33333333-3333-4333-8333-000000000102';

  r record;
  i int;
  v_loc uuid;
  v_imv uuid;
BEGIN
  -- Operador ativo para vincular o protocolo ao órgão da sessão atual
  SELECT id INTO v_op_id FROM dc.usuario_interno WHERE ativo ORDER BY criado_em LIMIT 1;
  IF v_op_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum operador interno ativo encontrado.';
  END IF;

  SELECT id INTO v_t_vendaval FROM dc.tipo_ocorrencia WHERE codigo = 'vendaval';
  SELECT id INTO v_t_inundacao FROM dc.tipo_ocorrencia WHERE codigo = 'inundacao';

  -- Garante que os 2 eventos existam
  INSERT INTO dc.evento_desastre (id, nome, descricao, inicio, situacao)
  VALUES
    (v_ev_vendaval, 'Vendaval e rajadas S/SE · Pelotas', 'Evento simulado de rajadas fortes atingindo Fragata, Areal, Três Vendas e Navegantes.', clock_timestamp() - interval '6 hours', 'ativo'),
    (v_ev_enchente, 'Alagamento Orla e Canal São Gonçalo', 'Elevação das águas no Laranjal, Colônia Z3, Navegantes e São Gonçalo (mock).', clock_timestamp() - interval '8 hours', 'ativo')
  ON CONFLICT (id) DO NOTHING;

  -- Evita duplicação caso executado novamente
  IF EXISTS (SELECT 1 FROM dc.ocorrencia WHERE id = v_oc_ev1) THEN
    RAISE NOTICE 'Mock de Mapeamento de Danos já carregado.';
    RETURN;
  END IF;

  -- Locais base, ocorrências consolidadas e protocolos vinculados ao órgão do operador
  INSERT INTO dc.local (id, logradouro, bairro, municipio, uf, referencia, origem)
  VALUES
    (v_loc_ev1, 'Setor Operacional Pelotas', 'Fragata', 'Pelotas', 'RS', 'Levantamento consolidado de vendaval (mock)', 'levantamento_campo'),
    (v_loc_ev2, 'Setor Operacional Orla', 'Laranjal', 'Pelotas', 'RS', 'Levantamento consolidado de alagamento (mock)', 'levantamento_campo');

  INSERT INTO dc.ocorrencia (id, evento_id, classificacao, tipo_ocorrencia_id, local_id, recebido_em, descricao, prioridade, situacao)
  VALUES
    (v_oc_ev1, v_ev_vendaval, 'natural', v_t_vendaval, v_loc_ev1, clock_timestamp() - interval '5 hours', 'Levantamento consolidado de imóveis afetados por vendaval em Pelotas (mock).', 'alta', 'em_atendimento'),
    (v_oc_ev2, v_ev_enchente, 'natural', v_t_inundacao, v_loc_ev2, clock_timestamp() - interval '6 hours', 'Levantamento consolidado de imóveis afetados por alagamento na Orla e São Gonçalo (mock).', 'alta', 'em_atendimento');

  INSERT INTO dc.protocolo (id, numero, ocorrencia_id, finalidade, aberto_em, responsavel_id, situacao)
  VALUES
    (v_prt_ev1, 'PRT-DANOS-2026-01', v_oc_ev1, 'Mapeamento consolidado de danos · Vendaval', clock_timestamp() - interval '5 hours', v_op_id, 'em_execucao'),
    (v_prt_ev2, 'PRT-DANOS-2026-02', v_oc_ev2, 'Mapeamento consolidado de danos · Alagamento', clock_timestamp() - interval '6 hours', v_op_id, 'em_execucao');

  -- Grupos de danos para Evento 1 (Vendaval) e Evento 2 (Alagamento)
  -- Cada linha cria N imóveis distintos no bairro especificado + registros em dc.dano
  FOR r IN
    SELECT * FROM (VALUES
      -- Evento 1: Vendaval e rajadas S/SE · Pelotas
      (v_oc_ev1, 'Fragata',     'cobertura',       'declarado',  14, 'Destelhamento parcial ou total reportado por moradores', 'telhas'),
      (v_oc_ev1, 'Fragata',     'cobertura',       'verificado',  9, 'Destelhamento confirmado em vistoria de campo',           'telhas'),
      (v_oc_ev1, 'Fragata',     'estrutura',       'verificado',  6, 'Avaria em beiral, muro ou alvenaria verificada',          'imoveis'),
      (v_oc_ev1, 'Areal',       'cobertura',       'declarado',  11, 'Telhas deslocadas durante rajadas S/SE',                  'telhas'),
      (v_oc_ev1, 'Areal',       'cobertura',       'verificado',  7, 'Cobertura danificada confirmada para entrega de lona',    'telhas'),
      (v_oc_ev1, 'Areal',       'infraestrutura',  'declarado',   5, 'Queda de ramal elétrico ou muro frontal',                 'pontos'),
      (v_oc_ev1, 'Três Vendas', 'cobertura',       'declarado',   8, 'Destelhamento parcial em residências unifamiliares',      'telhas'),
      (v_oc_ev1, 'Três Vendas', 'bens_domesticos', 'declarado',   6, 'Perda de colchões e eletrodomésticos por infiltração',    'itens'),
      (v_oc_ev1, 'Navegantes',  'cobertura',       'verificado',  6, 'Cumeeira e telhas danificadas com necessidade de lona',   'telhas'),
      (v_oc_ev1, 'Navegantes',  'estrutura',       'declarado',   5, 'Trincas e danos em paredes externas',                     'imoveis'),
      (v_oc_ev1, 'Centro',      'outro',           'declarado',   3, 'Grupo pequeno (< 5 imóveis) para validar supressão LGPD', 'ocorrencias'),

      -- Evento 2: Alagamento Orla e Canal São Gonçalo
      (v_oc_ev2, 'Laranjal',    'bens_domesticos', 'declarado',  16, 'Perda de móveis e eletrodomésticos por entrada de água',  'itens'),
      (v_oc_ev2, 'Laranjal',    'bens_domesticos', 'verificado', 10, 'Perda material verificada por equipe técnica',            'itens'),
      (v_oc_ev2, 'Laranjal',    'estrutura',       'verificado',  6, 'Umidade severa e danos em piso/alvenaria verificados',    'imoveis'),
      (v_oc_ev2, 'Colônia Z3',  'bens_domesticos', 'declarado',  12, 'Móveis e equipamentos de pesca atingidos pela cheia',     'itens'),
      (v_oc_ev2, 'Colônia Z3',  'infraestrutura',  'verificado',  7, 'Acesso viário e fossas comprometidos pela água',          'pontos'),
      (v_oc_ev2, 'Navegantes',  'bens_domesticos', 'verificado',  8, 'Perda de móveis e colchões confirmada em campo',          'itens'),
      (v_oc_ev2, 'Navegantes',  'estrutura',       'declarado',   5, 'Infiltração em alicerce e paredes',                       'imoveis'),
      (v_oc_ev2, 'São Gonçalo', 'bens_domesticos', 'declarado',   9, 'Bens domésticos atingidos por lâmina d''água',            'itens'),
      (v_oc_ev2, 'São Gonçalo', 'infraestrutura',  'declarado',   6, 'Drenagem obstruída e dano em calçada/acesso',             'pontos')
    ) AS t(oc_id, bairro, categoria, natureza, qtd_imoveis, descr, unidade)
  LOOP
    FOR i IN 1..r.qtd_imoveis LOOP
      INSERT INTO dc.local (logradouro, numero, bairro, municipio, uf, origem)
      VALUES ('Via residencial (mock)', (100 + i)::text, r.bairro, 'Pelotas', 'RS', 'levantamento_campo')
      RETURNING id INTO v_loc;

      INSERT INTO dc.imovel (local_id, tipo, descricao)
      VALUES (v_loc, 'residencial', 'Imóvel demonstrativo · ' || r.bairro)
      RETURNING id INTO v_imv;

      INSERT INTO dc.dano (
        ocorrencia_id, imovel_id, categoria, descricao, quantidade, unidade,
        natureza, avaliado_em, avaliador_id, avaliacao
      )
      VALUES (
        r.oc_id,
        v_imv,
        r.categoria,
        r.descr,
        1,
        r.unidade,
        r.natureza,
        CASE WHEN r.natureza = 'verificado' THEN clock_timestamp() - interval '35 minutes' ELSE NULL END,
        CASE WHEN r.natureza = 'verificado' THEN v_op_id ELSE NULL END,
        CASE WHEN r.natureza = 'verificado' THEN 'Verificação técnica em campo (mock demonstrativo)' ELSE NULL END
      );
    END LOOP;
  END LOOP;
END $$;

COMMIT;

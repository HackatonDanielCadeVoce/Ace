-- Carga OPCIONAL de dados mockados de Estoque de Materiais e órgãos parceiros (Pelotas/RS).
-- Execute manualmente apenas em ambiente local/homologação.

-- Mock demonstrativo de Estoque de Materiais (Pelotas/RS) para /estoque e /entregas-recursos
-- Todos os IDs usam prefixo 44444444-4444-4444-8444-... para fácil identificação.

BEGIN;

SELECT set_config('app.motivo', 'Carga de mock de Estoque de Materiais (Defesa Civil Pelotas)', true);

DO $$
DECLARE
  v_op_id uuid;
  v_org_id uuid;

  -- Locais dos 3 depósitos
  v_loc_central uuid := '44444444-4444-4444-8444-000000000101';
  v_loc_fragata uuid := '44444444-4444-4444-8444-000000000102';
  v_loc_areal   uuid := '44444444-4444-4444-8444-000000000103';

  -- Depósitos
  v_dep_central uuid := '44444444-4444-4444-8444-000000000201';
  v_dep_fragata uuid := '44444444-4444-4444-8444-000000000202';
  v_dep_areal   uuid := '44444444-4444-4444-8444-000000000203';

  -- Fornecedores
  v_forn_constr uuid := '44444444-4444-4444-8444-000000000301';
  v_forn_alim   uuid := '44444444-4444-4444-8444-000000000302';
  v_forn_estado uuid := '44444444-4444-4444-8444-000000000303';

  -- Materiais
  v_mat_lona    uuid;
  v_mat_cesta   uuid;
  v_mat_telha   uuid := '44444444-4444-4444-8444-000000000401';
  v_mat_agua    uuid := '44444444-4444-4444-8444-000000000402';
  v_mat_colchao uuid := '44444444-4444-4444-8444-000000000403';
  v_mat_higiene uuid := '44444444-4444-4444-8444-000000000404';
  v_mat_limpeza uuid := '44444444-4444-4444-8444-000000000405';
  v_mat_cobert  uuid := '44444444-4444-4444-8444-000000000406';

  -- Movimentações
  v_mov_ent1 uuid := '44444444-4444-4444-8444-000000000501';
  v_mov_ent2 uuid := '44444444-4444-4444-8444-000000000502';
  v_mov_ent3 uuid := '44444444-4444-4444-8444-000000000503';
  v_mov_trf1 uuid := '44444444-4444-4444-8444-000000000504';
  v_mov_trf2 uuid := '44444444-4444-4444-8444-000000000505';
BEGIN
  -- Operador e órgão ativos da sessão atual
  SELECT id, orgao_id INTO v_op_id, v_org_id
  FROM dc.usuario_interno
  WHERE ativo
  ORDER BY criado_em
  LIMIT 1;

  IF v_op_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum operador interno ativo encontrado.';
  END IF;

  -- Evita duplicação caso executado novamente
  IF EXISTS (SELECT 1 FROM dc.deposito WHERE id = v_dep_central) THEN
    RAISE NOTICE 'Mock de Estoque de Materiais já carregado.';
    RETURN;
  END IF;

  -- Locais dos depósitos
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, cep, referencia, ponto, origem)
  VALUES
    (v_loc_central, 'Av. Bento Gonçalves', '3390', 'Centro', 'Pelotas', 'RS', '96015140', 'Almoxarifado Central Defesa Civil', public.ST_SetSRID(public.ST_MakePoint(-52.3410, -31.7662), 4326), 'cadastro_operacional'),
    (v_loc_fragata, 'Av. Duque de Caxias', '250', 'Fragata', 'Pelotas', 'RS', '96030002', 'Ponto Avançado Fragata', public.ST_SetSRID(public.ST_MakePoint(-52.3698, -31.7589), 4326), 'cadastro_operacional'),
    (v_loc_areal,   'Av. Juscelino Kubitschek', '2100', 'Areal', 'Pelotas', 'RS', '96080000', 'Base Operacional Areal / Laranjal', public.ST_SetSRID(public.ST_MakePoint(-52.3135, -31.7632), 4326), 'cadastro_operacional')
  ON CONFLICT (id) DO NOTHING;

  -- 3 Depósitos no órgão da sessão
  INSERT INTO dc.deposito (id, nome, local_id, orgao_id, ativo)
  VALUES
    (v_dep_central, 'Almoxarifado Central · Defesa Civil', v_loc_central, v_org_id, true),
    (v_dep_fragata, 'Ponto Avançado · Fragata',            v_loc_fragata, v_org_id, true),
    (v_dep_areal,   'Base Operacional · Areal / Laranjal', v_loc_areal,   v_org_id, true);

  -- 3 Fornecedores
  INSERT INTO dc.fornecedor (id, nome, documento, contato, ativo)
  VALUES
    (v_forn_constr, 'Construsul Materiais Pelotas Ltda', '91.234.567/0001-10', '(53) 3222-4100 · suprimentos@construsul.demo', true),
    (v_forn_alim,   'Distribuidora Zona Sul Alimentos',  '92.345.678/0001-20', '(53) 3225-8820 · vendas@zonasul.demo',         true),
    (v_forn_estado, 'Defesa Civil Estadual RS (Repasse)', '87.934.675/0001-96', '199 · logistica@defesacivil.rs.gov.br',        true)
  ON CONFLICT (id) DO NOTHING;

  -- Materiais (reaproveita LONA-MOCK e CESTA-MOCK se existirem, e cadastra o restante)
  SELECT id INTO v_mat_lona FROM dc.material WHERE codigo = 'LONA-MOCK';
  IF v_mat_lona IS NULL THEN
    INSERT INTO dc.material (id, codigo, nome, descricao, unidade, fracionavel, ativo)
    VALUES ('22222222-2222-4222-8222-000000000021', 'LONA-MOCK', 'Lona plástica 6×4 m (200 micras)', 'Lona reforçada para cobertura provisória em destelhamentos', 'un', false, true)
    RETURNING id INTO v_mat_lona;
  ELSE
    UPDATE dc.material SET nome = 'Lona plástica 6×4 m (200 micras)', descricao = 'Lona reforçada para cobertura provisória em destelhamentos' WHERE id = v_mat_lona;
  END IF;

  SELECT id INTO v_mat_cesta FROM dc.material WHERE codigo = 'CESTA-MOCK';
  IF v_mat_cesta IS NULL THEN
    INSERT INTO dc.material (id, codigo, nome, descricao, unidade, fracionavel, ativo)
    VALUES ('22222222-2222-4222-8222-000000000022', 'CESTA-MOCK', 'Cesta básica emergencial', 'Cesta de alimentos para família de até 4 pessoas (15 dias)', 'un', false, true)
    RETURNING id INTO v_mat_cesta;
  ELSE
    UPDATE dc.material SET nome = 'Cesta básica emergencial', descricao = 'Cesta de alimentos para família de até 4 pessoas (15 dias)' WHERE id = v_mat_cesta;
  END IF;

  INSERT INTO dc.material (id, codigo, nome, descricao, unidade, fracionavel, ativo)
  VALUES
    (v_mat_telha,   'TELHA-FIB-6MM',  'Telha fibrocimento 6 mm (2,44×1,10 m)', 'Telha ondulada padrão Defesa Civil para reconstrução de cobertura', 'un',    false, true),
    (v_mat_agua,    'AGUA-FARDO-18L', 'Água potável (fardo 12×1,5 L)',         'Fardo de água mineral lacrado para consumo emergencial',           'fardo', false, true),
    (v_mat_colchao, 'COLCHAO-D28',    'Colchão de solteiro (densidade D28)',   'Colchão impermeabilizado para abrigos e famílias desalojadas',     'un',    false, true),
    (v_mat_higiene, 'KIT-HIGIENE',    'Kit higiene pessoal (família)',         'Sabonete, creme dental, escovas, papel higiênico e absorventes',   'kit',   false, true),
    (v_mat_limpeza, 'KIT-LIMPEZA',    'Kit limpeza residencial (pós-cheia)',   'Água sanitária, detergente, rodo, vassoura, luvas e balde',        'kit',   false, true),
    (v_mat_cobert,  'COBERTOR-TERM',  'Cobertor térmico / manta',              'Cobertor para acolhimento em baixas temperaturas',                 'un',    false, true)
  ON CONFLICT (codigo) DO NOTHING;

  -- Entrada 1: Materiais de cobertura (Construsul -> Almoxarifado Central)
  INSERT INTO dc.movimentacao_estoque (id, tipo, destino_deposito_id, fornecedor_id, responsavel_id, efetivada_em, motivo)
  VALUES (v_mov_ent1, 'entrada', v_dep_central, v_forn_constr, v_op_id, clock_timestamp() - interval '3 days', 'Entrada emergencial de telhas e lonas (ata municipal · mock)');
  INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
  VALUES
    (v_mov_ent1, v_mat_telha, 620),
    (v_mov_ent1, v_mat_lona,  240);

  -- Entrada 2: Alimentos e água (Zona Sul -> Almoxarifado Central)
  INSERT INTO dc.movimentacao_estoque (id, tipo, destino_deposito_id, fornecedor_id, responsavel_id, efetivada_em, motivo)
  VALUES (v_mov_ent2, 'entrada', v_dep_central, v_forn_alim, v_op_id, clock_timestamp() - interval '2 days', 'Reposição de cestas básicas e fardos de água potável (mock)');
  INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
  VALUES
    (v_mov_ent2, v_mat_cesta, 350),
    (v_mov_ent2, v_mat_agua,  480);

  -- Entrada 3: Kits dormitório, higiene e limpeza (Defesa Civil RS -> Almoxarifado Central)
  INSERT INTO dc.movimentacao_estoque (id, tipo, destino_deposito_id, fornecedor_id, responsavel_id, efetivada_em, motivo)
  VALUES (v_mov_ent3, 'entrada', v_dep_central, v_forn_estado, v_op_id, clock_timestamp() - interval '36 hours', 'Repasse estadual de kits humanitários e colchões (mock)');
  INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
  VALUES
    (v_mov_ent3, v_mat_colchao, 210),
    (v_mov_ent3, v_mat_higiene, 300),
    (v_mov_ent3, v_mat_limpeza, 260),
    (v_mov_ent3, v_mat_cobert,  400);

  -- Transferência 1: Pré-posicionamento no Ponto Avançado Fragata
  INSERT INTO dc.movimentacao_estoque (id, tipo, origem_deposito_id, destino_deposito_id, responsavel_id, efetivada_em, motivo)
  VALUES (v_mov_trf1, 'transferencia', v_dep_central, v_dep_fragata, v_op_id, clock_timestamp() - interval '12 hours', 'Pré-posicionamento preventivo para resposta a destelhamentos no Fragata (mock)');
  INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
  VALUES
    (v_mov_trf1, v_mat_telha,   180),
    (v_mov_trf1, v_mat_lona,     80),
    (v_mov_trf1, v_mat_cesta,    90),
    (v_mov_trf1, v_mat_agua,    120),
    (v_mov_trf1, v_mat_colchao,  50),
    (v_mov_trf1, v_mat_higiene,  80),
    (v_mov_trf1, v_mat_cobert,  100);

  -- Transferência 2: Pré-posicionamento na Base Operacional Areal / Laranjal
  INSERT INTO dc.movimentacao_estoque (id, tipo, origem_deposito_id, destino_deposito_id, responsavel_id, efetivada_em, motivo)
  VALUES (v_mov_trf2, 'transferencia', v_dep_central, v_dep_areal, v_op_id, clock_timestamp() - interval '6 hours', 'Pré-posicionamento preventivo para resposta a alagamentos no Laranjal e Areal (mock)');
  INSERT INTO dc.item_movimentacao (movimentacao_id, material_id, quantidade)
  VALUES
    (v_mov_trf2, v_mat_telha,    90),
    (v_mov_trf2, v_mat_lona,     55),
    (v_mov_trf2, v_mat_cesta,   110),
    (v_mov_trf2, v_mat_agua,    160),
    (v_mov_trf2, v_mat_colchao,  70),
    (v_mov_trf2, v_mat_higiene,  95),
    (v_mov_trf2, v_mat_limpeza, 110),
    (v_mov_trf2, v_mat_cobert,  120);
END $$;

COMMIT;

-- Órgãos parceiros envolvidos em entregas de recursos (Pelotas/RS)
BEGIN;
SELECT set_config('app.motivo', 'Adição de dois órgãos parceiros envolvidos em entregas de recursos (Pelotas)', true);

INSERT INTO dc.orgao (id, nome, sigla, tipo, contato, ativo)
VALUES
  ('55555555-5555-4555-8555-000000000001', 'Secretaria de Assistência Social (SAS · Pelotas)', 'SAS', 'assistencia_social', '(53) 3309-3600 · sas@pelotas.rs.gov.br', true),
  ('55555555-5555-4555-8555-000000000002', 'SANEP — Serviço Autônomo de Saneamento de Pelotas', 'SANEP', 'saneamento', '(53) 3026-1144 · atendimento@sanep.com.br', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO dc.encaminhamento (id, protocolo_id, orgao_id, motivo, enviado_em, prazo, situacao)
SELECT '55555555-5555-4555-8555-000000000101', p.id, '55555555-5555-4555-8555-000000000001',
       'Acompanhamento socioassistencial e entrega de cesta básica à família afetada',
       clock_timestamp() - interval '20 minutes', clock_timestamp() + interval '12 hours', 'em_execucao'
FROM dc.protocolo p WHERE p.id = '22222222-2222-4222-8222-000000007102'
ON CONFLICT (id) DO NOTHING;

INSERT INTO dc.encaminhamento (id, protocolo_id, orgao_id, motivo, enviado_em, prazo, situacao)
SELECT '55555555-5555-4555-8555-000000000102', p.id, '55555555-5555-4555-8555-000000000002',
       'Suporte de abastecimento de água potável e drenagem emergencial na área',
       clock_timestamp() - interval '45 minutes', clock_timestamp() + interval '12 hours', 'recebido'
FROM dc.protocolo p WHERE p.id = '22222222-2222-4222-8222-000000007105'
ON CONFLICT (id) DO NOTHING;

COMMIT;

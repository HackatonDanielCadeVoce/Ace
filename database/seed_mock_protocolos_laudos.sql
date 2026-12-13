-- Seed opcional de dados mockados para Protocolos e Laudos (/protocolos-laudos).
-- Popula 8 protocolos individuais realistas em Pelotas/RS cobrindo todas as categorias
-- (Risco de desabamento, Moradia irregular / Laudo habitacional, Árvore em risco,
-- Queda de árvore, Incêndio e Outros) e todos os estados operacionais
-- (Vistoria hoje, Vistoria agendada, Aguarda órgão, Laudo emitido, Em análise, Encerrado).
-- Idempotente: pode ser executado mais de uma vez sem duplicar registros.

BEGIN;

DO $$
DECLARE
  v_user_id uuid;
  v_org_dc  uuid;
  v_org_sas uuid := '55555555-5555-4555-8555-000000000001';
  v_org_sanep uuid := '55555555-5555-4555-8555-000000000002';
  v_org_smo uuid := '77770000-7777-4777-8777-000000000001';
  v_org_smqa uuid := '77770000-7777-4777-8777-000000000002';
  v_org_cbm uuid := '77770000-7777-4777-8777-000000000003';

  v_tipo_desab uuid;
  v_tipo_moradia uuid;
  v_tipo_arvore_risco uuid;
  v_tipo_queda_arvore uuid;
  v_tipo_incendio uuid;
  v_tipo_outro uuid;

  v_sis_wa uuid := '22222222-2222-4222-8222-000000000003';
  v_sis_portal uuid := '77770000-7777-4777-8777-000000000010';
  v_sis_199 uuid := '77770000-7777-4777-8777-000000000011';
  v_lote_wa uuid := '77770000-7777-4777-8777-000000000020';
  v_lote_portal uuid := '77770000-7777-4777-8777-000000000021';
  v_lote_199 uuid := '77770000-7777-4777-8777-000000000022';

  v_today_visit timestamptz;
BEGIN
  SELECT id, orgao_id INTO v_user_id, v_org_dc
  FROM dc.usuario_interno
  WHERE ativo
  ORDER BY criado_em
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum usuario_interno ativo encontrado para aplicar o seed de protocolos.';
  END IF;

  PERFORM set_config('app.usuario_id', v_user_id::text, true);
  PERFORM set_config('app.motivo', 'Seed mockado de Protocolos e Laudos (/protocolos-laudos)', true);

  -- Horário de vistoria para hoje (no fuso America/Sao_Paulo, garantindo data de hoje)
  v_today_visit := GREATEST(
    clock_timestamp() + interval '2 hours',
    date_trunc('day', clock_timestamp() AT TIME ZONE 'America/Sao_Paulo') AT TIME ZONE 'America/Sao_Paulo' + interval '14 hours'
  );
  IF (v_today_visit AT TIME ZONE 'America/Sao_Paulo')::date <> (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    v_today_visit := clock_timestamp() + interval '20 minutes';
  END IF;

  -- Tipos de ocorrência
  SELECT id INTO v_tipo_desab FROM dc.tipo_ocorrencia WHERE codigo = 'risco_desabamento';
  SELECT id INTO v_tipo_moradia FROM dc.tipo_ocorrencia WHERE codigo = 'moradia_irregular';
  SELECT id INTO v_tipo_arvore_risco FROM dc.tipo_ocorrencia WHERE codigo = 'arvore_em_risco';
  SELECT id INTO v_tipo_queda_arvore FROM dc.tipo_ocorrencia WHERE codigo = 'queda_arvore';
  SELECT id INTO v_tipo_incendio FROM dc.tipo_ocorrencia WHERE codigo = 'incendio';
  SELECT id INTO v_tipo_outro FROM dc.tipo_ocorrencia WHERE codigo = 'outro';

  -- Órgãos parceiros municipais de Pelotas (garante SAS/SANEP + SMO/SMQA/CBM-RS)
  INSERT INTO dc.orgao (id, nome, sigla, tipo, contato, ativo)
  VALUES
    (v_org_sas, 'Secretaria de Assistência Social (SAS · Pelotas)', 'SAS', 'assistencia_social', '(53) 3309-3600 · sas@pelotas.rs.gov.br', true),
    (v_org_sanep, 'SANEP — Serviço Autônomo de Saneamento de Pelotas', 'SANEP', 'saneamento', '(53) 3026-1144 · plantao@sanep.rs.gov.br', true),
    (v_org_smo, 'Secretaria de Obras e Pavimentação (SMO · Pelotas)', 'SMO', 'infraestrutura', '(53) 3227-1511 · smo@pelotas.rs.gov.br', true),
    (v_org_smqa, 'Secretaria de Qualidade Ambiental (SMQA · Pelotas)', 'SMQA', 'meio_ambiente', '(53) 3227-1642 · smqa@pelotas.rs.gov.br', true),
    (v_org_cbm, '3º Batalhão de Bombeiros Militar (Pelotas)', 'CBM-RS', 'seguranca', '193 · 3bbm@cbm.rs.gov.br', true)
  ON CONFLICT (id) DO NOTHING;

  -- Sistemas de origem e lotes para exibir Origem na listagem
  INSERT INTO dc.sistema_origem (id, codigo, nome, descricao, ativo)
  VALUES
    (v_sis_wa, 'whatsapp_chatbot', 'Chatbot WhatsApp Defesa Civil', 'Canal WhatsApp 24h da Defesa Civil de Pelotas', true),
    (v_sis_portal, 'portal_comunidade', 'Portal Comunidade', 'Solicitações enviadas pelo portal público /comunidade', true),
    (v_sis_199, 'plantao_199', 'Plantão 199 / Presencial', 'Registro telefônico 199 ou atendimento presencial', true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.lote_importacao (id, sistema_origem_id, chave_lote, recebido_em, concluido_em, situacao)
  VALUES
    (v_lote_wa, v_sis_wa, 'LOTE-MOCK-PRT-WA-2026', clock_timestamp() - interval '6 days', clock_timestamp() - interval '6 days', 'concluido'),
    (v_lote_portal, v_sis_portal, 'LOTE-MOCK-PRT-PORTAL-2026', clock_timestamp() - interval '6 days', clock_timestamp() - interval '6 days', 'concluido'),
    (v_lote_199, v_sis_199, 'LOTE-MOCK-PRT-199-2026', clock_timestamp() - interval '6 days', clock_timestamp() - interval '6 days', 'concluido')
  ON CONFLICT (id) DO NOTHING;

  -- Locais em Pelotas/RS
  INSERT INTO dc.local (id, logradouro, numero, bairro, municipio, uf, cep, referencia, ponto, origem)
  VALUES
    ('77770000-7777-4777-8777-000000001001', 'Rua Professor Araújo', '1140', 'São Gonçalo', 'Pelotas', 'RS', '96020-360', 'Próximo à ponte do Canal São Gonçalo', ST_SetSRID(ST_MakePoint(-52.3264, -31.7782), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001002', 'Rua Almirante Landim', '88', 'Navegantes', 'Pelotas', 'RS', '96075-010', 'Vila Navegantes II, acesso lateral', ST_SetSRID(ST_MakePoint(-52.3198, -31.7795), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001003', 'Av. Bento Gonçalves', '3412', 'Centro', 'Pelotas', 'RS', '96015-140', 'Canteiro central próximo à Praça Piratinino', ST_SetSRID(ST_MakePoint(-52.3422, -31.7644), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001004', 'Av. Ferreira Viana', '1520', 'Areal', 'Pelotas', 'RS', '96085-000', 'Em frente ao acesso residencial', ST_SetSRID(ST_MakePoint(-52.3095, -31.7589), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001005', 'Av. Fernando Osório', '2890', 'Três Vendas', 'Pelotas', 'RS', '96055-000', 'Casa de fundos com cobertura metálica', ST_SetSRID(ST_MakePoint(-52.3448, -31.7321), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001006', 'Rua Benjamin Constant', '610', 'Porto', 'Pelotas', 'RS', '96010-020', 'Sobrado antigo próximo ao Porto de Pelotas', ST_SetSRID(ST_MakePoint(-52.3338, -31.7751), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001007', 'Av. Antônio Augusto Assumpção Jr.', '420', 'Laranjal', 'Pelotas', 'RS', '96090-790', 'Faixa de praia / área baixa sujeita a ressaca', ST_SetSRID(ST_MakePoint(-52.2305, -31.7662), 4326), 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000001008', 'Av. Duque de Caxias', '1980', 'Fragata', 'Pelotas', 'RS', '96030-003', 'Muro de contenção lateral próximo à sanga', ST_SetSRID(ST_MakePoint(-52.3712, -31.7615), 4326), 'seed_protocolos')
  ON CONFLICT (id) DO NOTHING;

  -- Imóveis vinculados aos locais
  INSERT INTO dc.imovel (id, local_id, tipo, descricao, referencia_cadastral)
  VALUES
    ('77770000-7777-4777-8777-000000002001', '77770000-7777-4777-8777-000000001001', 'residencia', 'Residência unifamiliar de alvenaria com trincas estruturais na empena', 'PEL-SG-1140'),
    ('77770000-7777-4777-8777-000000002002', '77770000-7777-4777-8777-000000001002', 'residencia', 'Moradia mista em faixa alagável de ocupação consolidada', 'PEL-NV-0088'),
    ('77770000-7777-4777-8777-000000002003', '77770000-7777-4777-8777-000000001003', 'via_publica', 'Passeio público e fachada comercial sob eucalipto inclinado', 'PEL-CT-3412'),
    ('77770000-7777-4777-8777-000000002004', '77770000-7777-4777-8777-000000001004', 'residencia', 'Residência térrea com muro frontal atingido por queda de árvore', 'PEL-AR-1520'),
    ('77770000-7777-4777-8777-000000002005', '77770000-7777-4777-8777-000000001005', 'residencia', 'Residência atingida por incêndio elétrico na cozinha e cobertura', 'PEL-TV-2890'),
    ('77770000-7777-4777-8777-000000002006', '77770000-7777-4777-8777-000000001006', 'residencia', 'Sobrado antigo de alvenaria portante com desplacamento de laje', 'PEL-PT-0610'),
    ('77770000-7777-4777-8777-000000002007', '77770000-7777-4777-8777-000000001007', 'residencia', 'Moradia de madeira em área baixa próxima à orla do Laranjal', 'PEL-LR-0420'),
    ('77770000-7777-4777-8777-000000002008', '77770000-7777-4777-8777-000000001008', 'residencia', 'Residência de alvenaria com erosão no muro de arrimo dos fundos', 'PEL-FR-1980')
  ON CONFLICT (id) DO NOTHING;

  -- Pessoas solicitantes
  INSERT INTO dc.pessoa (id, nome, cpf, telefone)
  VALUES
    ('77770000-7777-4777-8777-000000003001', 'Cláudia Regina Soares', '41258963011', '53981124401'),
    ('77770000-7777-4777-8777-000000003002', 'Marcos Vinícius Duarte', '52369147022', '53984235502'),
    ('77770000-7777-4777-8777-000000003003', 'Helena Beatriz Farias', '63471258033', '53991346603'),
    ('77770000-7777-4777-8777-000000003004', 'Sérgio Luís Machado', '74582369044', '53996457704'),
    ('77770000-7777-4777-8777-000000003005', 'Patrícia Alves da Cunha', '85693471055', '53981568805'),
    ('77770000-7777-4777-8777-000000003006', 'Antônio Carlos Silveira', '96714582066', '53984679906'),
    ('77770000-7777-4777-8777-000000003007', 'Luciana Mendes Pereira', '17825693077', '53991781007'),
    ('77770000-7777-4777-8777-000000003008', 'Roberto Nunes Carvalho', '28936714088', '53996892108')
  ON CONFLICT (id) DO NOTHING;

  -- Registros externos/importados para exibir Origem (WhatsApp, Portal Comunidade, Plantão 199)
  INSERT INTO dc.registro_externo (id, sistema_origem_id, tipo_objeto, chave_externa)
  VALUES
    ('77770000-7777-4777-8777-000000004001', v_sis_wa, 'ocorrencia', 'MOCK-PRT-2026-0001'),
    ('77770000-7777-4777-8777-000000004002', v_sis_portal, 'ocorrencia', 'MOCK-PRT-2026-0002'),
    ('77770000-7777-4777-8777-000000004003', v_sis_199, 'ocorrencia', 'MOCK-PRT-2026-0003'),
    ('77770000-7777-4777-8777-000000004004', v_sis_wa, 'ocorrencia', 'MOCK-PRT-2026-0004'),
    ('77770000-7777-4777-8777-000000004005', v_sis_199, 'ocorrencia', 'MOCK-PRT-2026-0005'),
    ('77770000-7777-4777-8777-000000004006', v_sis_portal, 'ocorrencia', 'MOCK-PRT-2026-0006'),
    ('77770000-7777-4777-8777-000000004007', v_sis_portal, 'ocorrencia', 'MOCK-PRT-2026-0007'),
    ('77770000-7777-4777-8777-000000004008', v_sis_199, 'ocorrencia', 'MOCK-PRT-2026-0008')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO dc.registro_importado (
    id, lote_id, registro_externo_id, versao_origem, hash_conteudo,
    referencia_payload, recebido_em, processado_em, situacao
  )
  VALUES
    ('77770000-7777-4777-8777-000000004101', v_lote_wa, '77770000-7777-4777-8777-000000004001', 'v1', repeat('a1', 32), 'seed://prt-2026-0001', clock_timestamp() - interval '1 day', clock_timestamp() - interval '1 day', 'processado'),
    ('77770000-7777-4777-8777-000000004102', v_lote_portal, '77770000-7777-4777-8777-000000004002', 'v1', repeat('a2', 32), 'seed://prt-2026-0002', clock_timestamp() - interval '2 days', clock_timestamp() - interval '2 days', 'processado'),
    ('77770000-7777-4777-8777-000000004103', v_lote_199, '77770000-7777-4777-8777-000000004003', 'v1', repeat('a3', 32), 'seed://prt-2026-0003', clock_timestamp() - interval '2 days', clock_timestamp() - interval '2 days', 'processado'),
    ('77770000-7777-4777-8777-000000004104', v_lote_wa, '77770000-7777-4777-8777-000000004004', 'v1', repeat('a4', 32), 'seed://prt-2026-0004', clock_timestamp() - interval '1 day', clock_timestamp() - interval '1 day', 'processado'),
    ('77770000-7777-4777-8777-000000004105', v_lote_199, '77770000-7777-4777-8777-000000004005', 'v1', repeat('a5', 32), 'seed://prt-2026-0005', clock_timestamp() - interval '4 days', clock_timestamp() - interval '4 days', 'processado'),
    ('77770000-7777-4777-8777-000000004106', v_lote_portal, '77770000-7777-4777-8777-000000004006', 'v1', repeat('a6', 32), 'seed://prt-2026-0006', clock_timestamp() - interval '5 days', clock_timestamp() - interval '5 days', 'processado'),
    ('77770000-7777-4777-8777-000000004107', v_lote_portal, '77770000-7777-4777-8777-000000004007', 'v1', repeat('a7', 32), 'seed://prt-2026-0007', clock_timestamp() - interval '3 days', clock_timestamp() - interval '3 days', 'processado'),
    ('77770000-7777-4777-8777-000000004108', v_lote_199, '77770000-7777-4777-8777-000000004008', 'v1', repeat('a8', 32), 'seed://prt-2026-0008', clock_timestamp() - interval '6 days', clock_timestamp() - interval '6 days', 'processado')
  ON CONFLICT (id) DO NOTHING;

  -- Ocorrências individuais (classificacao = 'individual' para aparecerem em /protocolos-laudos)
  INSERT INTO dc.ocorrencia (
    id, classificacao, tipo_ocorrencia_id, local_id, imovel_id,
    recebido_em, descricao, prioridade, situacao, registro_origem_id
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000005001', 'individual', v_tipo_desab,
      '77770000-7777-4777-8777-000000001001', '77770000-7777-4777-8777-000000002001',
      clock_timestamp() - interval '22 hours',
      'Trincas diagonais com abertura crescente na parede lateral após solo encharcado próximo ao canal.',
      'critica', 'em_atendimento', '77770000-7777-4777-8777-000000004101'
    ),
    (
      '77770000-7777-4777-8777-000000005002', 'individual', v_tipo_moradia,
      '77770000-7777-4777-8777-000000001002', '77770000-7777-4777-8777-000000002002',
      clock_timestamp() - interval '2 days',
      'Solicitação de avaliação de habitabilidade e laudo para inclusão em aluguel social em área de várzea.',
      'alta', 'em_atendimento', '77770000-7777-4777-8777-000000004102'
    ),
    (
      '77770000-7777-4777-8777-000000005003', 'individual', v_tipo_arvore_risco,
      '77770000-7777-4777-8777-000000001003', '77770000-7777-4777-8777-000000002003',
      clock_timestamp() - interval '2 days',
      'Eucalipto de grande porte com raízes expostas e inclinação acentuada sobre a rede elétrica e calçada.',
      'alta', 'em_atendimento', '77770000-7777-4777-8777-000000004103'
    ),
    (
      '77770000-7777-4777-8777-000000005004', 'individual', v_tipo_queda_arvore,
      '77770000-7777-4777-8777-000000001004', '77770000-7777-4777-8777-000000002004',
      clock_timestamp() - interval '18 hours',
      'Queda de árvore sobre o muro frontal e beiral do telhado após rajadas de vento.',
      'media', 'em_atendimento', '77770000-7777-4777-8777-000000004104'
    ),
    (
      '77770000-7777-4777-8777-000000005005', 'individual', v_tipo_incendio,
      '77770000-7777-4777-8777-000000001005', '77770000-7777-4777-8777-000000002005',
      clock_timestamp() - interval '4 days',
      'Incêndio residencial controlado pelos Bombeiros; requerida vistoria estrutural e laudo de interdição parcial.',
      'alta', 'em_atendimento', '77770000-7777-4777-8777-000000004105'
    ),
    (
      '77770000-7777-4777-8777-000000005006', 'individual', v_tipo_desab,
      '77770000-7777-4777-8777-000000001006', '77770000-7777-4777-8777-000000002006',
      clock_timestamp() - interval '5 days',
      'Desplacamento de reboco e fissuras na laje de cobertura em sobrado antigo no bairro Porto.',
      'critica', 'em_atendimento', '77770000-7777-4777-8777-000000004106'
    ),
    (
      '77770000-7777-4777-8777-000000005007', 'individual', v_tipo_moradia,
      '77770000-7777-4777-8777-000000001007', '77770000-7777-4777-8777-000000002007',
      clock_timestamp() - interval '3 days',
      'Solicitação de laudo habitacional para família residente em área sujeita a alagamentos recorrentes.',
      'media', 'em_triagem', '77770000-7777-4777-8777-000000004107'
    ),
    (
      '77770000-7777-4777-8777-000000005008', 'individual', v_tipo_outro,
      '77770000-7777-4777-8777-000000001008', '77770000-7777-4777-8777-000000002008',
      clock_timestamp() - interval '6 days',
      'Erosão em talude lateral junto à sanga com risco ao muro de arrimo; escoramento concluído.',
      'media', 'concluida', '77770000-7777-4777-8777-000000004108'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Vínculo pessoa <-> ocorrência
  INSERT INTO dc.pessoa_ocorrencia (id, pessoa_id, ocorrencia_id, papel, registrado_em, origem)
  VALUES
    ('77770000-7777-4777-8777-000000005101', '77770000-7777-4777-8777-000000003001', '77770000-7777-4777-8777-000000005001', 'solicitante', clock_timestamp() - interval '22 hours', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005102', '77770000-7777-4777-8777-000000003002', '77770000-7777-4777-8777-000000005002', 'solicitante', clock_timestamp() - interval '2 days', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005103', '77770000-7777-4777-8777-000000003003', '77770000-7777-4777-8777-000000005003', 'solicitante', clock_timestamp() - interval '2 days', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005104', '77770000-7777-4777-8777-000000003004', '77770000-7777-4777-8777-000000005004', 'solicitante', clock_timestamp() - interval '18 hours', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005105', '77770000-7777-4777-8777-000000003005', '77770000-7777-4777-8777-000000005005', 'solicitante', clock_timestamp() - interval '4 days', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005106', '77770000-7777-4777-8777-000000003006', '77770000-7777-4777-8777-000000005006', 'solicitante', clock_timestamp() - interval '5 days', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005107', '77770000-7777-4777-8777-000000003007', '77770000-7777-4777-8777-000000005007', 'solicitante', clock_timestamp() - interval '3 days', 'seed_protocolos'),
    ('77770000-7777-4777-8777-000000005108', '77770000-7777-4777-8777-000000003008', '77770000-7777-4777-8777-000000005008', 'solicitante', clock_timestamp() - interval '6 days', 'seed_protocolos')
  ON CONFLICT (id) DO NOTHING;

  -- Protocolos (8 registros: PRT-2026-0001 .. PRT-2026-0008)
  INSERT INTO dc.protocolo (
    id, numero, ocorrencia_id, finalidade, aberto_em, encerrado_em,
    responsavel_id, situacao, motivo_encerramento
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000006001', 'PRT-2026-0001', '77770000-7777-4777-8777-000000005001',
      'Vistoria estrutural emergencial e avaliação de interdição preventiva',
      clock_timestamp() - interval '20 hours', NULL, v_user_id, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006002', 'PRT-2026-0002', '77770000-7777-4777-8777-000000005002',
      'Avaliação habitacional e articulação para aluguel social e drenagem',
      clock_timestamp() - interval '2 days', NULL, v_user_id, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006003', 'PRT-2026-0003', '77770000-7777-4777-8777-000000005003',
      'Avaliação fitossanitária e supressão preventiva de árvore em risco',
      clock_timestamp() - interval '2 days', NULL, v_user_id, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006004', 'PRT-2026-0004', '77770000-7777-4777-8777-000000005004',
      'Vistoria pós-queda de árvore e avaliação de danos em muro residencial',
      clock_timestamp() - interval '16 hours', NULL, v_user_id, 'aberto', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006005', 'PRT-2026-0005', '77770000-7777-4777-8777-000000005005',
      'Vistoria estrutural pós-incêndio e emissão de laudo técnico',
      clock_timestamp() - interval '4 days', NULL, v_user_id, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006006', 'PRT-2026-0006', '77770000-7777-4777-8777-000000005006',
      'Inspeção estrutural de sobrado antigo e emissão de laudo de interdição',
      clock_timestamp() - interval '5 days', NULL, v_user_id, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006007', 'PRT-2026-0007', '77770000-7777-4777-8777-000000005007',
      'Análise de vulnerabilidade habitacional e deferimento de laudo',
      clock_timestamp() - interval '3 days', NULL, v_user_id, 'em_analise', NULL
    ),
    (
      '77770000-7777-4777-8777-000000006008', 'PRT-2026-0008', '77770000-7777-4777-8777-000000005008',
      'Estabilização de talude lateral e contenção emergencial de erosão',
      clock_timestamp() - interval '6 days', clock_timestamp() - interval '1 day',
      v_user_id, 'encerrado', 'Escoramento concluído pela SMO e área liberada após nova inspeção.'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Encaminhamentos a órgãos parceiros
  INSERT INTO dc.encaminhamento (
    id, protocolo_id, orgao_id, responsavel_id, motivo,
    enviado_em, prazo, concluido_em, situacao, resultado
  )
  VALUES
    -- PRT-0001 (Vistoria hoje): encaminhamento SAS já concluído para triagem social
    (
      '77770000-7777-4777-8777-000000007001', '77770000-7777-4777-8777-000000006001',
      v_org_sas, v_user_id, 'Triagem socioassistencial preventiva da família residente',
      clock_timestamp() - interval '18 hours', clock_timestamp() + interval '1 day',
      clock_timestamp() - interval '10 hours', 'concluido', 'Família cadastrada e orientada para abrigo temporário se houver interdição.'
    ),
    -- PRT-0002 (Aguarda órgão — prazo urgente): SAS em execução + SANEP enviado
    (
      '77770000-7777-4777-8777-000000007002', '77770000-7777-4777-8777-000000006002',
      v_org_sas, v_user_id, 'Parecer social para inclusão em benefício eventual de aluguel social',
      clock_timestamp() - interval '36 hours', clock_timestamp() + interval '18 hours',
      NULL, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000007003', '77770000-7777-4777-8777-000000006002',
      v_org_sanep, v_user_id, 'Verificação de desobstrução da rede pluvial na Rua Almirante Landim',
      clock_timestamp() - interval '30 hours', clock_timestamp() + interval '2 days',
      NULL, 'enviado', NULL
    ),
    -- PRT-0003 (Aguarda órgão): SMQA recebido
    (
      '77770000-7777-4777-8777-000000007004', '77770000-7777-4777-8777-000000006003',
      v_org_smqa, v_user_id, 'Autorização e programação de poda/supressão emergencial de eucalipto',
      clock_timestamp() - interval '32 hours', clock_timestamp() + interval '36 hours',
      NULL, 'recebido', NULL
    ),
    -- PRT-0004 (Vistoria agendada): SMQA já acionada e concluída na retirada inicial de galhos
    (
      '77770000-7777-4777-8777-000000007005', '77770000-7777-4777-8777-000000006004',
      v_org_smqa, v_user_id, 'Desobstrução da calçada e recolhimento dos galhos caídos',
      clock_timestamp() - interval '14 hours', clock_timestamp() + interval '1 day',
      clock_timestamp() - interval '6 hours', 'concluido', 'Via desobstruída; aguardando vistoria estrutural da Defesa Civil no muro.'
    ),
    -- PRT-0005 (Laudo emitido): CBM-RS e SAS concluídos
    (
      '77770000-7777-4777-8777-000000007006', '77770000-7777-4777-8777-000000006005',
      v_org_cbm, v_user_id, 'Relatório de combate a incêndio e rescaldo da residência',
      clock_timestamp() - interval '4 days', clock_timestamp() - interval '3 days',
      clock_timestamp() - interval '3 days', 'concluido', 'Foco extinto sem vítimas; rede elétrica desligada preventivamente.'
    ),
    (
      '77770000-7777-4777-8777-000000007007', '77770000-7777-4777-8777-000000006005',
      v_org_sas, v_user_id, 'Acompanhamento familiar e concessão de kits emergenciais',
      clock_timestamp() - interval '3 days', clock_timestamp() - interval '2 days',
      clock_timestamp() - interval '2 days', 'concluido', 'Família acolhida em casa de parentes com suporte assistencial ativo.'
    ),
    -- PRT-0006 (Laudo emitido): SMO concluído
    (
      '77770000-7777-4777-8777-000000007008', '77770000-7777-4777-8777-000000006006',
      v_org_smo, v_user_id, 'Isolamento de passeio público em frente ao sobrado com risco de queda de reboco',
      clock_timestamp() - interval '4 days', clock_timestamp() - interval '3 days',
      clock_timestamp() - interval '3 days', 'concluido', 'Sinalização e tapume de isolamento instalados na calçada.'
    ),
    -- PRT-0008 (Encerrado): SMO concluído
    (
      '77770000-7777-4777-8777-000000007009', '77770000-7777-4777-8777-000000006008',
      v_org_smo, v_user_id, 'Contenção emergencial do talude lateral e limpeza da drenagem',
      clock_timestamp() - interval '5 days', clock_timestamp() - interval '2 days',
      clock_timestamp() - interval '2 days', 'concluido', 'Talude estabilizado com enrocamento e drenagem desobstruída.'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Tarefas de atendimento
  INSERT INTO dc.tarefa_atendimento (
    id, protocolo_id, encaminhamento_id, responsavel_id, descricao,
    prazo, iniciada_em, concluida_em, situacao, resultado
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000007101', '77770000-7777-4777-8777-000000006001',
      NULL, v_user_id, 'Realizar vistoria estrutural com registro fotográfico das fissuras',
      v_today_visit, clock_timestamp() - interval '3 hours', NULL, 'em_execucao', NULL
    ),
    (
      '77770000-7777-4777-8777-000000007102', '77770000-7777-4777-8777-000000006002',
      '77770000-7777-4777-8777-000000007002', v_user_id, 'Consolidar parecer social da SAS para emissão do laudo habitacional',
      clock_timestamp() + interval '18 hours', NULL, NULL, 'pendente', NULL
    ),
    (
      '77770000-7777-4777-8777-000000007103', '77770000-7777-4777-8777-000000006007',
      NULL, v_user_id, 'Agendar vistoria complementar de habitabilidade no Laranjal',
      clock_timestamp() + interval '3 days', NULL, NULL, 'pendente', NULL
    ),
    (
      '77770000-7777-4777-8777-000000007104', '77770000-7777-4777-8777-000000006008',
      '77770000-7777-4777-8777-000000007009', v_user_id, 'Inspeção final pós-obra de estabilização do muro de arrimo',
      clock_timestamp() - interval '1 day', clock_timestamp() - interval '2 days',
      clock_timestamp() - interval '1 day', 'concluida', 'Contenção validada sem sinais de nova movimentação.'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Vistorias (hoje, agendada e realizadas)
  INSERT INTO dc.vistoria (
    id, protocolo_id, imovel_id, responsavel_id, agendada_em, realizada_em,
    situacao, conclusoes, recomendacoes
  )
  VALUES
    -- PRT-0001: Vistoria hoje
    (
      '77770000-7777-4777-8777-000000008001', '77770000-7777-4777-8777-000000006001',
      '77770000-7777-4777-8777-000000002001', v_user_id,
      v_today_visit, NULL, 'agendada', NULL, NULL
    ),
    -- PRT-0003: Vistoria realizada confirmando necessidade de poda/supressão
    (
      '77770000-7777-4777-8777-000000008002', '77770000-7777-4777-8777-000000006003',
      '77770000-7777-4777-8777-000000002003', v_user_id,
      clock_timestamp() - interval '36 hours', clock_timestamp() - interval '34 hours',
      'realizada',
      'Constatada inclinação de aproximadamente 20 graus com exposição parcial do sistema radicular em solo saturado.',
      'Isolamento preventivo do passeio e supressão controlada pela SMQA com apoio da concessionária de energia.'
    ),
    -- PRT-0004: Vistoria agendada (+2 dias)
    (
      '77770000-7777-4777-8777-000000008003', '77770000-7777-4777-8777-000000006004',
      '77770000-7777-4777-8777-000000002004', v_user_id,
      clock_timestamp() + interval '2 days', NULL, 'agendada', NULL, NULL
    ),
    -- PRT-0005: Vistoria realizada (base do laudo LAU-2026-0001)
    (
      '77770000-7777-4777-8777-000000008004', '77770000-7777-4777-8777-000000006005',
      '77770000-7777-4777-8777-000000002005', v_user_id,
      clock_timestamp() - interval '3 days', clock_timestamp() - interval '3 days',
      'realizada',
      'Comprometimento da estrutura de cobertura da cozinha e fiação elétrica; paredes portantes dos dormitórios preservadas.',
      'Interdição parcial da cozinha até reconstrução do madeiramento e revisão elétrica completa por profissional habilitado.'
    ),
    -- PRT-0006: Vistoria realizada (base do laudo LAU-2026-0002)
    (
      '77770000-7777-4777-8777-000000008005', '77770000-7777-4777-8777-000000006006',
      '77770000-7777-4777-8777-000000002006', v_user_id,
      clock_timestamp() - interval '4 days', clock_timestamp() - interval '4 days',
      'realizada',
      'Armadura corroída e fissuração severa na laje frontal do pavimento superior com risco de queda de fragmentos.',
      'Interdição preventiva do pavimento superior e escoramento imediato com acompanhamento de engenheiro estrutural.'
    ),
    -- PRT-0008: Vistoria realizada (protocolo encerrado)
    (
      '77770000-7777-4777-8777-000000008006', '77770000-7777-4777-8777-000000006008',
      '77770000-7777-4777-8777-000000002008', v_user_id,
      clock_timestamp() - interval '2 days', clock_timestamp() - interval '1 day',
      'realizada',
      'Obra de contenção lateral concluída e talude estabilizado sem novos deslocamentos.',
      'Manter calhas e drenagem desobstruídas; protocolo apto para encerramento.'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Solicitações de laudo
  INSERT INTO dc.solicitacao_laudo (
    id, protocolo_id, solicitante_id, imovel_id, finalidade,
    solicitada_em, situacao, justificativa_decisao
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000008501', '77770000-7777-4777-8777-000000006001',
      '77770000-7777-4777-8777-000000003001', '77770000-7777-4777-8777-000000002001',
      'Laudo técnico de estabilidade estrutural para avaliação de permanência na moradia',
      clock_timestamp() - interval '19 hours', 'solicitada', NULL
    ),
    (
      '77770000-7777-4777-8777-000000008502', '77770000-7777-4777-8777-000000006002',
      '77770000-7777-4777-8777-000000003002', '77770000-7777-4777-8777-000000002002',
      'Laudo habitacional para encaminhamento ao programa de aluguel social da SAS',
      clock_timestamp() - interval '44 hours', 'em_analise', NULL
    ),
    (
      '77770000-7777-4777-8777-000000008503', '77770000-7777-4777-8777-000000006005',
      '77770000-7777-4777-8777-000000003005', '77770000-7777-4777-8777-000000002005',
      'Laudo técnico pós-incêndio para interdição parcial e seguro/assistência',
      clock_timestamp() - interval '4 days', 'deferida', 'Deferido após vistoria técnica presencial.'
    ),
    (
      '77770000-7777-4777-8777-000000008504', '77770000-7777-4777-8777-000000006006',
      '77770000-7777-4777-8777-000000003006', '77770000-7777-4777-8777-000000002006',
      'Laudo de interdição preventiva do pavimento superior do sobrado',
      clock_timestamp() - interval '5 days', 'deferida', 'Deferido em razão do risco iminente de desplacamento.'
    ),
    (
      '77770000-7777-4777-8777-000000008505', '77770000-7777-4777-8777-000000006007',
      '77770000-7777-4777-8777-000000003007', '77770000-7777-4777-8777-000000002007',
      'Laudo habitacional para família em área de risco hidrológico no Laranjal',
      clock_timestamp() - interval '3 days', 'deferida', 'Deferido; aguardando vistoria complementar para emissão.'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Arquivos PDF de laudos emitidos (situacao = 'disponivel')
  INSERT INTO dc.arquivo (
    id, chave_armazenamento, nome_original, mime_type, tamanho_bytes,
    hash_conteudo, recebido_em, origem, situacao
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000009001',
      'laudos/2026/LAU-2026-0001-v1.pdf',
      'LAU-2026-0001-v1.pdf',
      'application/pdf',
      1530,
      'b9347468bb2fe5f967cb0d8de16d633f7ff2dbd764e318d91fe235a1cc2f69f9',
      clock_timestamp() - interval '2 days',
      'emissao_laudo_interno',
      'disponivel'
    ),
    (
      '77770000-7777-4777-8777-000000009002',
      'laudos/2026/LAU-2026-0002-v1.pdf',
      'LAU-2026-0002-v1.pdf',
      'application/pdf',
      1462,
      '681feb735aca5e36fbecbaafc23ee7021d07290969ad6d06a06b97a7e3b08f27',
      clock_timestamp() - interval '3 days',
      'emissao_laudo_interno',
      'disponivel'
    )
  ON CONFLICT (id) DO NOTHING;

  -- Vincula arquivos dos laudos às respectivas vistorias realizadas
  INSERT INTO dc.vistoria_arquivo (vistoria_id, arquivo_id)
  VALUES
    ('77770000-7777-4777-8777-000000008004', '77770000-7777-4777-8777-000000009001'),
    ('77770000-7777-4777-8777-000000008005', '77770000-7777-4777-8777-000000009002')
  ON CONFLICT DO NOTHING;

  -- Documentos emitidos (Laudos — trigger atender_solicitacao atualiza solicitacao_laudo para 'atendida')
  INSERT INTO dc.documento_emitido (
    id, protocolo_id, vistoria_id, solicitacao_laudo_id,
    tipo, numero, versao, emitido_em, emissor_id, arquivo_id
  )
  VALUES
    (
      '77770000-7777-4777-8777-000000009501',
      '77770000-7777-4777-8777-000000006005',
      '77770000-7777-4777-8777-000000008004',
      '77770000-7777-4777-8777-000000008503',
      'laudo', 'LAU-2026-0001', 1,
      clock_timestamp() - interval '2 days',
      v_user_id,
      '77770000-7777-4777-8777-000000009001'
    ),
    (
      '77770000-7777-4777-8777-000000009502',
      '77770000-7777-4777-8777-000000006006',
      '77770000-7777-4777-8777-000000008005',
      '77770000-7777-4777-8777-000000008504',
      'laudo', 'LAU-2026-0002', 1,
      clock_timestamp() - interval '3 days',
      v_user_id,
      '77770000-7777-4777-8777-000000009002'
    )
  ON CONFLICT (id) DO NOTHING;
END $$;

COMMIT;

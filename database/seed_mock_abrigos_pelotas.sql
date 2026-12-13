-- Seed opcional de abrigos reais de Pelotas/RS (referência histórica mai/2024)
-- com operações ativas e acolhimentos demonstrativos para /abrigos, /comunidade e /mapa-previsao.
-- Nomes, endereços, bairros e coordenadas seguem os 8 abrigos oficiais mapeados em
-- dashboard/data/pelotas_dashboard.json (shelters_may2024).
-- Idempotente: pode ser executado mais de uma vez sem duplicar registros.

BEGIN;

DO $$
DECLARE
  v_user_id uuid;
  v_org_dc  uuid;
  v_event_id uuid;
  v_br_today date := (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;

  -- Auxiliar para inserir família + membros + acolhimento + pessoa_acolhida
  v_fam_id uuid;
  v_resp_id uuid;
  v_adm_id uuid;
  v_mem_id uuid;
  v_idx int;
  rec record;
BEGIN
  SELECT id, orgao_id INTO v_user_id, v_org_dc
  FROM dc.usuario_interno
  WHERE ativo
  ORDER BY criado_em
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Nenhum usuario_interno ativo encontrado para aplicar o seed de abrigos.';
  END IF;

  SELECT id INTO v_event_id
  FROM dc.evento_desastre
  WHERE situacao IN ('ativo', 'monitoramento')
  ORDER BY CASE situacao WHEN 'ativo' THEN 0 ELSE 1 END, inicio DESC
  LIMIT 1;

  PERFORM set_config('app.usuario_id', v_user_id::text, true);
  PERFORM set_config(
    'app.motivo',
    'Seed de abrigos reais de Pelotas (referência mai/2024) e acolhimento emergencial com excedente justificado',
    true
  );

  -- 1. Locais dos 8 abrigos reais de Pelotas/RS
  INSERT INTO dc.local (
    id, logradouro, numero, bairro, municipio, uf, referencia, ponto, origem
  )
  VALUES
    ('88880000-8888-4888-8888-000000001001', 'Colônia de Pescadores Z3', 's/n', 'Colônia Z3', 'Pelotas', 'RS', 'Salão Paroquial João Paulo II — referência mai/2024', ST_SetSRID(ST_MakePoint(-52.1568, -31.6995), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001002', 'Rua Cinco', '100', 'Laranjal', 'Pelotas', 'RS', 'EEEM Dr. Edmar Fetter — atendimento Pontal da Barra/Laranjal', ST_SetSRID(ST_MakePoint(-52.2385, -31.7638), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001003', 'Rua Luís de Camões', '625', 'Três Vendas', 'Pelotas', 'RS', 'ESEF / UFPel — ginásio esportivo', ST_SetSRID(ST_MakePoint(-52.3376, -31.7453), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001004', 'Av. Ildefonso Simões Lopes', '2791', 'Três Vendas', 'Pelotas', 'RS', 'IFSul Campus Visconde da Graça (CAVG)', ST_SetSRID(ST_MakePoint(-52.3137, -31.7145), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001005', 'Rua Alberto Rosa', '580', 'Porto', 'Pelotas', 'RS', 'Ginásio da AABB Pelotas — cedido à UFPel / Zona do Porto', ST_SetSRID(ST_MakePoint(-52.3372, -31.7782), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001006', 'Av. Dom Joaquim', '1618', 'Três Vendas', 'Pelotas', 'RS', 'Cenáculo — espaço comunitário de apoio', ST_SetSRID(ST_MakePoint(-52.3340, -31.7519), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001007', 'Rua Santo Antônio', '86', 'Três Vendas', 'Pelotas', 'RS', 'Santa Teresinha Futebol Clube', ST_SetSRID(ST_MakePoint(-52.3472, -31.7410), 4326), 'seed_abrigos_pelotas'),
    ('88880000-8888-4888-8888-000000001008', 'Av. Fernando Osório', '6745', 'Três Vendas', 'Pelotas', 'RS', 'Exército de Salvação — núcleo Três Vendas', ST_SetSRID(ST_MakePoint(-52.3452, -31.7165), 4326), 'seed_abrigos_pelotas')
  ON CONFLICT (id) DO NOTHING;

  -- 2. Cadastro físico dos 8 abrigos (capacidade_cadastrada baseada na referência mai/2024)
  INSERT INTO dc.abrigo (
    id, nome, local_id, orgao_id, capacidade_cadastrada, contato_publico, ativo
  )
  VALUES
    ('88880000-8888-4888-8888-000000002001', 'Z3 — Salão Paroquial João Paulo II', '88880000-8888-4888-8888-000000001001', v_org_dc, 160, '(53) 3226-1099 · Plantão Colônia Z3', true),
    ('88880000-8888-4888-8888-000000002002', 'Laranjal — Escola Edmar Fetter', '88880000-8888-4888-8888-000000001002', v_org_dc, 160, '(53) 3226-4120 · Coord. Laranjal', true),
    ('88880000-8888-4888-8888-000000002003', 'ESEF / UFPel', '88880000-8888-4888-8888-000000001003', v_org_dc, 120, '(53) 3273-2752 · Apoio UFPel', true),
    ('88880000-8888-4888-8888-000000002004', 'IFSul — CAVG', '88880000-8888-4888-8888-000000001004', v_org_dc, 120, '(53) 3309-5550 · Campus CAVG', true),
    ('88880000-8888-4888-8888-000000002005', 'AABB Pelotas', '88880000-8888-4888-8888-000000001005', v_org_dc, 100, '(53) 3222-1990 · Plantão Porto / AABB', true),
    ('88880000-8888-4888-8888-000000002006', 'Cenáculo', '88880000-8888-4888-8888-000000001006', v_org_dc, 60, '(53) 3223-1199 · Coordenação Defesa Civil', true),
    ('88880000-8888-4888-8888-000000002007', 'Santa Teresinha Futebol Clube', '88880000-8888-4888-8888-000000001007', v_org_dc, 40, '(53) 3273-1199 · Núcleo Três Vendas', true),
    ('88880000-8888-4888-8888-000000002008', 'Exército de Salvação', '88880000-8888-4888-8888-000000001008', v_org_dc, 40, '(53) 3273-4488 · Apoio Social', true)
  ON CONFLICT (id) DO NOTHING;

  -- 3. Operações abertas em 5 abrigos (os outros 3 permanecem fechados/prontidão para testes)
  --    - AABB Pelotas: cap. operacional 24 -> 26 acolhidos (Excedente +2 / 108%)
  --    - Laranjal Edmar Fetter: cap. operacional 30 -> 27 acolhidos (Lotação crítica 90%)
  --    - Z3 João Paulo II: cap. operacional 40 -> 22 acolhidos (55%)
  --    - ESEF / UFPel: cap. operacional 40 -> 18 acolhidos (45%)
  --    - IFSul CAVG: cap. operacional 40 -> 11 acolhidos (28%)
  INSERT INTO dc.operacao_abrigo (
    id, abrigo_id, evento_id, inicio, fim, capacidade_operacional, situacao
  )
  VALUES
    ('88880000-8888-4888-8888-000000003001', '88880000-8888-4888-8888-000000002001', v_event_id, clock_timestamp() - interval '36 hours', NULL, 40, 'aberta'),
    ('88880000-8888-4888-8888-000000003002', '88880000-8888-4888-8888-000000002002', v_event_id, clock_timestamp() - interval '32 hours', NULL, 30, 'aberta'),
    ('88880000-8888-4888-8888-000000003003', '88880000-8888-4888-8888-000000002003', v_event_id, clock_timestamp() - interval '28 hours', NULL, 40, 'aberta'),
    ('88880000-8888-4888-8888-000000003004', '88880000-8888-4888-8888-000000002004', v_event_id, clock_timestamp() - interval '24 hours', NULL, 40, 'aberta'),
    ('88880000-8888-4888-8888-000000003005', '88880000-8888-4888-8888-000000002005', v_event_id, clock_timestamp() - interval '30 hours', NULL, 24, 'aberta')
  ON CONFLICT (id) DO NOTHING;

  -- 4. Acolhimentos familiares realistas (só insere se ainda não houver acolhimentos do seed)
  IF NOT EXISTS (
    SELECT 1 FROM dc.acolhimento
    WHERE id = '88880000-8888-4888-8888-000000006001'
  ) THEN
    FOR rec IN
      SELECT * FROM (VALUES
        -- AABB Pelotas (7 famílias = 26 pessoas -> excedente +2 sobre cap. 24)
        (1,  '88880000-8888-4888-8888-000000003005'::uuid, 'Marta Conceição Oliveira',  4, 26, 'Família da região das Doquinhas; 1 idoso hipertenso (uso contínuo)'),
        (2,  '88880000-8888-4888-8888-000000003005'::uuid, 'Jorge Luís da Rosa',        4, 24, '2 crianças em idade escolar; necessita colchão extra e cobertores'),
        (3,  '88880000-8888-4888-8888-000000003005'::uuid, 'Simone Ribeiro Tavares',    5, 22, 'Bebê de 8 meses (fralda M e fórmula infantil); casa alagada na Várzea'),
        (4,  '88880000-8888-4888-8888-000000003005'::uuid, 'Edson Moura Barcellos',     3, 20, 'Pessoa com mobilidade reduzida; alocado no piso térreo'),
        (5,  '88880000-8888-4888-8888-000000003005'::uuid, 'Vera Lúcia Gonçalves',      4, 18, 'Moradora da Rua Benjamin Constant; água atingiu 60cm na sala'),
        (6,  '88880000-8888-4888-8888-000000003005'::uuid, 'Paulo César Bittencourt',   3, 14, 'Encaminhado pela equipe de resgate do Porto'),
        (7,  '88880000-8888-4888-8888-000000003005'::uuid, 'Elaine Cristina Medeiros',  3, 10, 'Chegada emergencial noturna; excedente justificado por risco iminente'),

        -- Laranjal — Escola Edmar Fetter (7 famílias = 27 pessoas -> 90% da cap. 30)
        (8,  '88880000-8888-4888-8888-000000003002'::uuid, 'Adriana Souza Bandeira',    4, 28, 'Família evacuada do Pontal da Barra; 1 idoso com diabetes'),
        (9,  '88880000-8888-4888-8888-000000003002'::uuid, 'Fábio Henrique Morales',    4, 25, 'Resgate preventivo na faixa de praia do Valverde'),
        (10, '88880000-8888-4888-8888-000000003002'::uuid, 'Nádia Regina Silveira',     5, 23, '3 crianças; necessita kit higiene e alimentação infantil'),
        (11, '88880000-8888-4888-8888-000000003002'::uuid, 'Cláudio Roberto Lemos',     3, 21, 'Moradia de madeira ilhada no Balneário Santo Antônio'),
        (12, '88880000-8888-4888-8888-000000003002'::uuid, 'Tatiane Ferreira Vaz',      4, 19, 'Gestante (7 meses) acompanhada pela enfermagem da SMS'),
        (13, '88880000-8888-4888-8888-000000003002'::uuid, 'Gilberto Machado Neves',    4, 15, 'Família de pescadores artesanais do Pontal da Barra'),
        (14, '88880000-8888-4888-8888-000000003002'::uuid, 'Rosângela Duarte Campos',   3, 12, 'Idosa acompanhada pela filha e neta'),

        -- Z3 — Salão Paroquial João Paulo II (6 famílias = 22 pessoas -> 55% da cap. 40)
        (15, '88880000-8888-4888-8888-000000003001'::uuid, 'Valdir Teixeira Costa',     4, 32, 'Pescador artesanal da Colônia Z3; avanço da Lagoa dos Patos'),
        (16, '88880000-8888-4888-8888-000000003001'::uuid, 'Marilene Borges dos Santos',4, 30, '2 idosos; necessitam medicação para pressão'),
        (17, '88880000-8888-4888-8888-000000003001'::uuid, 'Renato Pereira Goulart',    3, 26, 'Casa na margem da lagoa evacuada preventivamente'),
        (18, '88880000-8888-4888-8888-000000003001'::uuid, 'Cátia Denise Freitas',      4, 22, 'Família com bebê de 1 ano; recebeu cesta e cobertores'),
        (19, '88880000-8888-4888-8888-000000003001'::uuid, 'Osvaldo Rodrigues Lima',    3, 18, 'Morador local em apoio com líderes comunitários da Z3'),
        (20, '88880000-8888-4888-8888-000000003001'::uuid, 'Sueli Aparecida Martins',   4, 14, 'Resgate de barco concluído sem feridos'),

        -- ESEF / UFPel (5 famílias = 18 pessoas -> 45% da cap. 40)
        (21, '88880000-8888-4888-8888-000000003003'::uuid, 'Daniele Cardoso Vieira',    4, 24, 'Família desalojada do Bairro Navegantes; acolhida com apoio UFPel'),
        (22, '88880000-8888-4888-8888-000000003003'::uuid, 'Anderson Luiz Fonseca',     3, 20, 'Casa destelhada durante rajadas de vento S/SE'),
        (23, '88880000-8888-4888-8888-000000003003'::uuid, 'Bárbara Cristiane Lopes',   4, 18, '2 crianças pequenas; encaminhada pela triagem da SAS'),
        (24, '88880000-8888-4888-8888-000000003003'::uuid, 'Leandro Augusto Pires',     4, 15, 'Família do São Gonçalo; aguarda recuo das águas'),
        (25, '88880000-8888-4888-8888-000000003003'::uuid, 'Mônica Salete Monteiro',    3, 11, 'Idosa com acompanhamento médico regular'),

        -- IFSul — CAVG (3 famílias = 11 pessoas -> 28% da cap. 40)
        (26, '88880000-8888-4888-8888-000000003004'::uuid, 'Rafael Nogueira Ramos',     4, 20, 'Família da zona norte / Três Vendas desalojada por alagamento'),
        (27, '88880000-8888-4888-8888-000000003004'::uuid, 'Cristiane Mello Azevedo',   4, 16, '2 estudantes acolhidos; apoio da equipe do CAVG'),
        (28, '88880000-8888-4888-8888-000000003004'::uuid, 'Hélio dos Passos Junior',   3, 12, 'Residência em área baixa próxima à sanga')
      ) AS t(seq, op_id, resp_nome, qtd, horas_atras, obs)
    LOOP
      v_resp_id := ('88880000-8888-4888-8888-000000004' || lpad(rec.seq::text, 3, '0'))::uuid;
      v_fam_id  := ('88880000-8888-4888-8888-000000005' || lpad(rec.seq::text, 3, '0'))::uuid;
      v_adm_id  := ('88880000-8888-4888-8888-000000006' || lpad(rec.seq::text, 3, '0'))::uuid;

      INSERT INTO dc.pessoa (id, nome)
      VALUES (v_resp_id, rec.resp_nome)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO dc.familia (id, responsavel_id, cadastrada_em, observacao)
      VALUES (v_fam_id, v_resp_id, clock_timestamp() - (rec.horas_atras || ' hours')::interval, rec.obs)
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
      VALUES (v_fam_id, v_resp_id, 'responsavel', v_br_today - 3)
      ON CONFLICT DO NOTHING;

      INSERT INTO dc.acolhimento (id, operacao_abrigo_id, familia_id, entrada_em, observacao)
      VALUES (
        v_adm_id,
        rec.op_id,
        v_fam_id,
        clock_timestamp() - (rec.horas_atras || ' hours')::interval,
        rec.obs
      )
      ON CONFLICT (id) DO NOTHING;

      INSERT INTO dc.pessoa_acolhida (acolhimento_id, pessoa_id, entrada_em)
      VALUES (
        v_adm_id,
        v_resp_id,
        clock_timestamp() - (rec.horas_atras || ' hours')::interval
      );

      FOR v_idx IN 1..(rec.qtd - 1) LOOP
        INSERT INTO dc.pessoa (nome)
        VALUES (
          CASE v_idx
            WHEN 1 THEN 'Familiar 1 · ' || split_part(rec.resp_nome, ' ', array_length(string_to_array(rec.resp_nome, ' '), 1))
            WHEN 2 THEN 'Familiar 2 · ' || split_part(rec.resp_nome, ' ', array_length(string_to_array(rec.resp_nome, ' '), 1))
            ELSE 'Dependente ' || v_idx || ' · ' || split_part(rec.resp_nome, ' ', array_length(string_to_array(rec.resp_nome, ' '), 1))
          END
        )
        RETURNING id INTO v_mem_id;

        INSERT INTO dc.membro_familia (familia_id, pessoa_id, parentesco, inicio)
        VALUES (v_fam_id, v_mem_id, 'dependente', v_br_today - 3);

        INSERT INTO dc.pessoa_acolhida (acolhimento_id, pessoa_id, entrada_em)
        VALUES (
          v_adm_id,
          v_mem_id,
          clock_timestamp() - (rec.horas_atras || ' hours')::interval
        );
      END LOOP;
    END LOOP;
  END IF;
END $$;

COMMIT;

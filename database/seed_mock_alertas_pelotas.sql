-- Carga OPCIONAL de fontes de dados e áreas geográficas públicas de Pelotas para /alertas/novo.
-- Execute manualmente apenas em ambiente local/homologação.

BEGIN;
SELECT set_config('app.motivo', 'Carga de fontes de dados e áreas geográficas públicas de Pelotas para alertas', true);

INSERT INTO dc.fonte_dados (id, nome, organizacao, referencia, descricao, ativo)
VALUES
  ('66666666-6666-4666-8666-000000000001', 'Defesa Civil de Pelotas · Centro de Operações', 'Prefeitura Municipal de Pelotas', 'Plantão 199 / Boletim Municipal', 'Fonte institucional municipal para emissão de alertas oficiais', true),
  ('66666666-6666-4666-8666-000000000002', 'INMET · Instituto Nacional de Meteorologia', 'Ministério da Agricultura e Pecuária', 'Alert-AS / INMET RS', 'Avisos meteorológicos oficiais para o Sul do Rio Grande do Sul', true),
  ('66666666-6666-4666-8666-000000000003', 'Motor experimental Minuano / SGB 2025', 'Defesa Civil Pelotas / SGB-CPRM', 'Simulação territorial Pelotas', 'Referência técnica de apoio à decisão baseada em setores SGB 2025', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO dc.area_geografica (id, nome, categoria, geometria, fonte_id, emitida_em, valida_desde, valida_ate, publicavel)
VALUES
  (
    '66666666-6666-4666-8666-000000000101',
    'Orla do Laranjal e Balneário Valverde',
    'risco_enchente',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.248 -31.782, -52.212 -31.782, -52.212 -31.745, -52.248 -31.745, -52.248 -31.782))'), 4326)),
    '66666666-6666-4666-8666-000000000001',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  ),
  (
    '66666666-6666-4666-8666-000000000102',
    'Colônia de Pescadores Z3',
    'risco_enchente',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.172 -31.714, -52.140 -31.714, -52.140 -31.688, -52.172 -31.688, -52.172 -31.714))'), 4326)),
    '66666666-6666-4666-8666-000000000001',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  ),
  (
    '66666666-6666-4666-8666-000000000103',
    'Canal São Gonçalo, Balsa e Navegantes',
    'risco_enchente',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.355 -31.795, -52.310 -31.795, -52.310 -31.768, -52.355 -31.768, -52.355 -31.795))'), 4326)),
    '66666666-6666-4666-8666-000000000001',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  ),
  (
    '66666666-6666-4666-8666-000000000104',
    'Fragata e Cohab Guabiroba',
    'vento_previsto',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.392 -31.772, -52.352 -31.772, -52.352 -31.742, -52.392 -31.742, -52.392 -31.772))'), 4326)),
    '66666666-6666-4666-8666-000000000002',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  ),
  (
    '66666666-6666-4666-8666-000000000105',
    'Três Vendas e Areal',
    'vento_previsto',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.358 -31.755, -52.302 -31.755, -52.302 -31.715, -52.358 -31.715, -52.358 -31.755))'), 4326)),
    '66666666-6666-4666-8666-000000000002',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  ),
  (
    '66666666-6666-4666-8666-000000000106',
    'Centro e Bairro Porto',
    'area_atingida',
    public.ST_Multi(public.ST_SetSRID(public.ST_GeomFromText('POLYGON((-52.352 -31.778, -52.325 -31.778, -52.325 -31.754, -52.352 -31.754, -52.352 -31.778))'), 4326)),
    '66666666-6666-4666-8666-000000000001',
    clock_timestamp(),
    clock_timestamp() - interval '1 day',
    clock_timestamp() + interval '30 days',
    true
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;
